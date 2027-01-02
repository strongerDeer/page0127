import { after, NextRequest } from 'next/server';

import { revalidateBookInfoPages } from '@/shared/lib/cache/revalidateBookInfoPages';
import { revalidateOfficialHomeShelf } from '@/shared/lib/cache/revalidateOfficialHomeShelf';
import { toKstDateKey } from '@/shared/lib/date';

import { bookSelect, withPersonalMemo } from '@/entities/book/api/bookMemo';
import { ensureProviderCatalog } from '@/entities/book/api/ensureProviderCatalog';
import { warmSpine } from '@/entities/book/api/warmShelfImage';
import { pickBookUpdate } from '@/entities/book/model/bookUpdateFields';
import {
  isNewlyCompleted,
  ONE_LINE_REVIEW_MAX_LENGTH,
} from '@/entities/book/model/completion';
import { RATING_MAX } from '@/entities/book/model/rating';

import { createActivity } from '../../_helpers/activity';
import { getCurrentUser, getSupabaseClient } from '../../_helpers/auth';
import { removeDeletedBookNotifications } from '../../_helpers/bookDeletion';
import {
  errorResponse,
  notFoundResponse,
  successResponse,
} from '../../_helpers/response';
import { syncBingoRegistration } from '../../_helpers/syncBingoRegistration';
import { syncLifeBookAcrossReadings } from '../../_helpers/syncLifeBookAcrossReadings';

type Params = {
  params: Promise<{ id: string }>;
};

/**
 * GET /api/books/:id
 * 특정 책 상세 조회
 *
 * 비공개 책은 소유자만 조회 가능 — 방문자에게 개인 메모 등이 새어나가지 않도록 한다.
 */
export async function GET(request: NextRequest, { params }: Params) {
  try {
    const supabase = await getSupabaseClient();
    const { id } = await params;
    const { user } = await getCurrentUser();

    const { data, error } = await supabase
      .from('books')
      // 비로그인이면 메모를 붙이지 않는다(book_memos 는 anon 권한이 없다)
      .select(bookSelect(!!user))
      .eq('id', id)
      .single();

    if (error) return notFoundResponse('책');

    if (!data.is_public && data.user_id !== user?.id) {
      return notFoundResponse('책');
    }

    // 메모는 RLS 가 주인에게만 붙여 준다 — 남의 공개 책이거나 비로그인이면 null 이다
    return successResponse(withPersonalMemo(data));
  } catch {
    return errorResponse('책 조회에 실패했어요.');
  }
}

/**
 * PATCH /api/books/:id
 * 책 정보 수정 — 본인 소유 책만 수정할 수 있다.
 */
export async function PATCH(request: NextRequest, { params }: Params) {
  try {
    const supabase = await getSupabaseClient();
    const { id } = await params;
    const body = await request.json();
    const completeToday =
      body.status === 'completed' &&
      request.nextUrl.searchParams.get('complete') === 'today';

    const { user, error: authError } = await getCurrentUser();
    if (authError) return authError;

    const { rating, one_line_review: review } = body;
    const trimmedReview =
      typeof review === 'string' ? review.trim() : undefined;
    if (completeToday) {
      if (
        rating !== undefined &&
        (!Number.isInteger(rating) || rating < 0 || rating > RATING_MAX)
      ) {
        return errorResponse('별점을 확인해 주세요.', 400);
      }
      if (
        review !== undefined &&
        (trimmedReview === undefined ||
          trimmedReview.length > ONE_LINE_REVIEW_MAX_LENGTH)
      ) {
        return errorResponse(
          `한 줄 평은 ${ONE_LINE_REVIEW_MAX_LENGTH}자까지 쓸 수 있어요.`,
          400
        );
      }
    }

    const { data: oldBook } = await supabase
      .from('books')
      .select('status,isbn')
      .eq('id', id)
      .eq('user_id', user.id)
      .single();

    if (
      !completeToday &&
      oldBook &&
      typeof body.isbn === 'string' &&
      body.isbn !== oldBook.isbn &&
      body.source !== 'manual'
    ) {
      await ensureProviderCatalog(body.isbn);
    }

    const now = new Date();
    const update = supabase
      .from('books')
      // 받은 본문을 통째로 넣지 않고 허용한 칸만 넣는다(Mass Assignment 방지 — bookUpdateFields)
      .update({
        ...(completeToday
          ? {
              status: 'completed',
              completed_date: toKstDateKey(now),
              completed_year: null,
              rating,
              one_line_review:
                trimmedReview === undefined ? undefined : trimmedReview || null,
            }
          : pickBookUpdate(body)),
        updated_at: now.toISOString(),
      })
      .eq('id', id)
      .eq('user_id', user.id);
    // 책상에서 같은 책을 동시에 완료해도 한 요청만 상태를 바꾸고 활동을 남긴다.
    if (completeToday) update.eq('status', 'reading');
    const { data, error } = await update.select().maybeSingle();

    if (error) return notFoundResponse('책');
    if (!data) {
      return completeToday && oldBook
        ? errorResponse('이미 독서 상태가 바뀌었어요.', 409)
        : notFoundResponse('책');
    }

    if (body.is_public !== undefined) revalidateOfficialHomeShelf();

    if (
      completeToday ||
      body.status === 'completed' ||
      'completed_date' in body ||
      'completed_year' in body
    )
      await syncBingoRegistration(supabase, user.id, [data]);

    // 인생책은 '회독'이 아니라 '책'을 꼽은 것이다 → 같은 책의 다른 회독에도 반영한다.
    // 안 맞추면 책장(회독을 합쳐 인생책으로 표시)과 상세(행 그대로)가 어긋난다.
    if (!completeToday && typeof body.is_life_book === 'boolean') {
      await syncLifeBookAcrossReadings({
        supabase,
        userId: user.id,
        isbn: data.isbn,
        isLifeBook: body.is_life_book,
        exceptBookId: id,
      });
    }

    // status가 completed로 변경된 경우 활동 생성.
    // 판정은 클라이언트 계측(book_complete)과 같은 함수를 쓴다 — 두 곳에 각각
    // 적으면 한쪽만 고치는 날 활동 기록과 GA 수치가 조용히 어긋난다.
    if (completeToday || isNewlyCompleted(oldBook?.status, body.status)) {
      await createActivity({
        supabase,
        userId: user.id,
        bookId: id,
        activityType: 'book_completed',
      });
    }

    if (
      data.is_public &&
      data.spine_image &&
      (body.spine_image !== undefined ||
        body.isbn !== undefined ||
        body.is_public === true)
    )
      after(() => warmSpine(data, body.spine_image !== undefined));

    revalidateBookInfoPages();
    return successResponse(data);
  } catch {
    return errorResponse('책 수정에 실패했어요.');
  }
}

/**
 * DELETE /api/books/:id
 * 책 삭제 — 본인 소유 책만 삭제할 수 있다.
 *
 * 학습 포인트: Supabase delete()는 조건에 안 걸리는 행이 0개여도 에러를 던지지 않는다.
 * 그래서 .select()로 실제 삭제된 행을 받아 빈 배열이면 "소유자가 아니거나 없음"으로 처리한다.
 */
export async function DELETE(request: NextRequest, { params }: Params) {
  try {
    const supabase = await getSupabaseClient();
    const { id } = await params;

    const { user, error: authError } = await getCurrentUser();
    if (authError) return authError;

    const { data, error } = await supabase
      .from('books')
      .delete()
      .eq('id', id)
      .eq('user_id', user.id)
      .select();

    if (error) return errorResponse(error.message);
    if (!data || data.length === 0) return notFoundResponse('책');

    revalidateOfficialHomeShelf();
    await removeDeletedBookNotifications([id]);

    revalidateBookInfoPages();
    return successResponse({ message: '삭제됐어요.' });
  } catch {
    return errorResponse('책 삭제에 실패했어요.');
  }
}

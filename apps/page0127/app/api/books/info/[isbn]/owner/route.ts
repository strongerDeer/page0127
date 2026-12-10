import { createAdminClient } from '@/shared/config/supabase/admin';
import { createAnonClient } from '@/shared/config/supabase/anon';

import { formatCompletedWhen } from '@/entities/book';
import { getReadingDurationDays } from '@/entities/book/model/bookFacts';
import { toDisplayName } from '@/entities/profile/model/displayName';
import { isOfficialUsername } from '@/entities/profile/model/officialLibrary';
import { getBookQuotes } from '@/entities/quote';

import { errorResponse, successResponse } from '../../../../_helpers/response';

import type { BookInfoOwner } from '@/widgets/book/model/bookInfoOwner';

type RouteContext = { params: Promise<{ isbn: string }> };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** 누가 보든 같은 공개 정보라 CDN 에 잠깐 둔다 — 주인이 고치면 길어야 1분 뒤 반영 */
const CACHE = 'public, s-maxage=60, stale-while-revalidate=300';

const respond = (body: BookInfoOwner | null) => {
  const response = successResponse(body);
  response.headers.set('Cache-Control', CACHE);
  return response;
};

/**
 * GET /api/books/info/[isbn]/owner?from=아이디&rec=기록id — 책 정보 페이지의 "OO님의 기록" 카드.
 *
 * 책 정보 페이지는 CDN 캐시(ISR)라 서버에서 ?from 을 읽으면 캐시가 깨진다 →
 * 카드만 브라우저가 여기서 받는다(/me 와 같은 섬 방식).
 *
 * - 공개 기록만: 익명 클라이언트 + is_public 명시. 주소를 손으로 바꿔도 이미 공개된 것 이상은 안 나온다.
 * - rec 가 이 사람·이 ISBN 의 기록이 아니면 null (다른 책 기록을 이 책 페이지에 붙이지 않게).
 * - 모은 문장: 공식 서재일 때만, service_role 로 읽는다(본인만 읽는 RLS).
 *   메모는 어느 서재든 본인만 — 생각 정리용 글이라 공개 전제가 아니다(2026-12-09 HJ).
 */
export async function GET(request: Request, { params }: RouteContext) {
  const { isbn } = await params;
  const url = new URL(request.url);
  const username = url.searchParams.get('from');
  const recordId = url.searchParams.get('rec');

  if (!username || !recordId || !UUID.test(recordId)) return respond(null);

  try {
    const anon = createAnonClient();
    const { data: profile } = await anon
      .from('profiles')
      .select('id, username, nickname, photo_url')
      .eq('username', username)
      .maybeSingle();
    if (!profile) return respond(null);

    const { data: book, error } = await anon
      .from('books')
      .select(
        'id, status, rating, is_life_book, one_line_review, start_date, completed_date, completed_year'
      )
      .eq('id', recordId)
      .eq('user_id', profile.id)
      .eq('isbn', isbn)
      .eq('is_public', true)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!book) return respond(null);

    // 공식 서재만 모은 문장을 보인다(2026-12-09 HJ: 문장만 공개, 메모는 빼기)
    const quotes: BookInfoOwner['quotes'] = isOfficialUsername(profile.username)
      ? (await getBookQuotes(createAdminClient(), profile.id, isbn)).map(
          ({ id, text, page }) => ({ id, text, page })
        )
      : [];

    return respond({
      username: profile.username,
      displayName: toDisplayName(profile),
      photoUrl: profile.photo_url,
      recordId: book.id,
      status: book.status,
      rating: book.rating,
      isLifeBook: book.is_life_book,
      oneLineReview: book.one_line_review?.trim() || null,
      completedWhen: formatCompletedWhen(book),
      startDate: book.start_date,
      readingDays:
        book.status === 'completed' && book.start_date && book.completed_date
          ? getReadingDurationDays(book.start_date, book.completed_date)
          : null,
      quotes,
    });
  } catch (error) {
    const response = errorResponse(
      `서재 주인 기록을 불러오지 못했어요: ${error instanceof Error ? error.message : error}`,
      503
    );
    response.headers.set('Cache-Control', 'no-store');
    return response;
  }
}

import { revalidateBookInfoPages } from '@/shared/lib/cache/revalidateBookInfoPages';
import { quotePostgrestValue } from '@/shared/lib/postgrestFilter';

import { readBookMemo } from '@/entities/book/api/bookMemo';

import { getCurrentUser, getSupabaseClient } from '../../../../_helpers/auth';
import { removeDeletedBookNotifications } from '../../../../_helpers/bookDeletion';
import { errorResponse, successResponse } from '../../../../_helpers/response';

type RouteContext = { params: Promise<{ isbn: string }> };

/** DELETE /api/books/info/[isbn]/wishlist — 내 서재에서 이 책의 읽고 싶어요만 해제한다. */
export async function DELETE(_request: Request, { params }: RouteContext) {
  try {
    const { user, error: authError } = await getCurrentUser();
    if (authError) return authError;

    const { isbn } = await params;
    const supabase = await getSupabaseClient();
    const { data: wishlist, error: lookupError } = await supabase
      .from('books')
      .select(
        'id, updated_at, start_date, completed_date, completed_year, rating, one_line_review, tags, personal_memo, book_memos(memo)'
      )
      .eq('user_id', user.id)
      .eq('isbn', isbn)
      .eq('status', 'want_to_read');

    if (lookupError) {
      console.error('읽고 싶어요 조회 실패:', lookupError.message);
      return errorResponse('읽고 싶어요 상태를 확인하지 못했어요.');
    }

    // 기존 메모나 기록이 있는 책은 서재에서 내용을 확인하고 관리할 수 있게 한다.
    if (
      wishlist.some((book) =>
        Boolean(
          book.start_date ||
            book.completed_date ||
            book.completed_year ||
            book.rating !== null ||
            book.one_line_review?.trim() ||
            book.tags?.length ||
            book.personal_memo?.trim() ||
            readBookMemo(book.book_memos)?.trim()
        )
      )
    ) {
      return errorResponse(
        '메모나 독서 기록이 있는 책이에요. 내 서재에서 확인해 주세요.',
        409
      );
    }

    if (wishlist.length === 0) return successResponse({ isWishlisted: false });

    // 조회 뒤 다른 화면에서 수정하거나 읽기 시작한 행은 지우지 않는다.
    const revisions = wishlist
      .map(
        ({ id, updated_at }) =>
          `and(id.eq.${quotePostgrestValue(id)},updated_at.eq.${quotePostgrestValue(updated_at)})`
      )
      .join(',');
    const { data, error } = await supabase
      .from('books')
      .delete()
      .eq('user_id', user.id)
      .eq('isbn', isbn)
      .eq('status', 'want_to_read')
      .or(revisions)
      .select('id');

    if (error) {
      console.error('읽고 싶어요 해제 실패:', error.message);
      return errorResponse('읽고 싶어요에서 빼지 못했어요.');
    }

    if (data.length > 0) {
      await removeDeletedBookNotifications(data.map(({ id }) => id));
      revalidateBookInfoPages();
    }

    if (data.length !== wishlist.length) {
      return errorResponse(
        '서재 기록이 바뀌었어요. 새로고침한 뒤 다시 확인해 주세요.',
        409
      );
    }

    return successResponse({ isWishlisted: false });
  } catch {
    return errorResponse('읽고 싶어요에서 빼지 못했어요.');
  }
}

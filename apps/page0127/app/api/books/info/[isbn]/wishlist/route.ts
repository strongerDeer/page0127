import { revalidateBookInfoPages } from '@/shared/lib/cache/revalidateBookInfoPages';

import { getCurrentUser, getSupabaseClient } from '../../../../_helpers/auth';
import { removeDeletedBookNotifications } from '../../../../_helpers/bookDeletion';
import { errorResponse, successResponse } from '../../../../_helpers/response';

type RouteContext = { params: Promise<{ isbn: string }> };

/** DELETE /api/books/info/[isbn]/wishlist — 내 서재에서 이 책의 읽고 싶어요만 해제한다. */
export async function DELETE(_request: Request, { params }: RouteContext) {
  try {
    const { error: authError } = await getCurrentUser();
    if (authError) return authError;

    const { isbn } = await params;
    const supabase = await getSupabaseClient();
    const { data: removedIds, error } = await supabase.rpc(
      'remove_book_wishlist',
      {
        p_isbn: isbn,
      }
    );

    if (error?.code === '40001') {
      return errorResponse(
        '서재 기록이 바뀌었어요. 새로고침한 뒤 다시 확인해 주세요.',
        409
      );
    }
    if (error) {
      console.error('읽고 싶어요 해제 실패:', error.message);
      return errorResponse('읽고 싶어요에서 빼지 못했어요.');
    }
    if (removedIds === null) {
      return errorResponse(
        '댓글이나 독서 기록이 있는 책이에요. 내 서재에서 확인해 주세요.',
        409
      );
    }

    if (removedIds.length > 0) {
      await removeDeletedBookNotifications(removedIds);
      revalidateBookInfoPages();
    }
    return successResponse({ isWishlisted: false });
  } catch {
    return errorResponse('읽고 싶어요에서 빼지 못했어요.');
  }
}

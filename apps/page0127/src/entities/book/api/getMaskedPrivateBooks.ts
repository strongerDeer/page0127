import { createAdminClient } from '@/shared/config/supabase/admin';

import type { PrivateBookRow } from '../model/maskPrivateBook';
import type { Book } from '../types';

import 'server-only';

export type PrivateCompletedBookRow = PrivateBookRow &
  Pick<Book, 'id' | 'page_count' | 'rating' | 'category'>;

/**
 * 방문자 화면에서 익명 책과 독서량 합계를 만들기 위한 서버 전용 자료.
 *
 * 비공개 책은 RLS 가 방문자에게 아예 돌려주지 않으므로 service_role 로 읽는다.
 * id·ISBN은 재독 구분에, 쪽수·평점·분야는 합계에만 쓴다. 책 목록은 가림 처리 후 화면으로 넘긴다.
 * 읽는 중·읽고 싶어요는 세지 않는다 — "독서 카운터"는 완독 수라서다.
 */
export const getPrivateCompletedBookRows = async (
  userId: string
): Promise<PrivateCompletedBookRow[]> => {
  try {
    const admin = createAdminClient();
    const pageSize = 1000;
    const books: PrivateCompletedBookRow[] = [];

    for (let offset = 0; ; offset += pageSize) {
      const { data, error } = await admin
        .from('books')
        .select(
          'id, isbn, status, read_count, completed_date, completed_year, created_at, page_count, rating, category'
        )
        .eq('user_id', userId)
        .eq('is_public', false)
        .eq('status', 'completed')
        .order('id')
        .range(offset, offset + pageSize - 1);

      if (error) throw error;
      books.push(...data);
      if (data.length < pageSize) return books;
    }
  } catch (error) {
    console.error('비공개 책 수 조회 실패:', error);
    return [];
  }
};

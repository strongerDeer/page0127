import { createAnonClient } from '@/shared/config/supabase/anon';

import { catalogVisibilityFilter } from './catalogVisibility';

/**
 * 서재 기록(books, 사람마다 한 줄)에서 공용 책 정보(global_books, 책마다 한 줄)로 가는 다리.
 *
 * 두 표를 잇는 건 ISBN 하나뿐이다. 책 정보 페이지(/books/info/[id])가 보여 주는 책만 돌려준다 —
 * 승인된 책 + 직접 등록 책 제외(catalogVisibilityFilter). 없으면 null → 부르는 쪽은 지금 페이지에 머문다.
 *
 * 쓰는 곳: 서재 방문자 링크(/[username]/[bookId]/info), 내 기록 페이지의 책 이야기 카드·책 정보 링크.
 */
export const getCatalogBookId = async (
  isbn: string | null | undefined
): Promise<string | null> => {
  if (!isbn) return null;

  const { data, error } = await createAnonClient()
    .from('global_books')
    .select('id')
    .eq('isbn', isbn)
    .eq('review_status', 'approved')
    .or(catalogVisibilityFilter(null))
    .limit(1)
    .maybeSingle();

  if (error) {
    console.warn(`[catalog-id] 책 정보 조회 실패 (isbn=${isbn}): ${error.message}`);
    return null;
  }

  return data?.id ?? null;
};

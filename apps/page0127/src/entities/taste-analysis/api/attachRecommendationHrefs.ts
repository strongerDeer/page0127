import { recommendationBookHref } from '../model/recommendationHref';

import type { BookRecommendation } from '../types';
import type { SupabaseClient } from '@supabase/supabase-js';

/** 추천 행에 "보러 가기" 주소를 붙인 것 — 화면은 이 타입을 받는다 */
export type BookRecommendationWithHref = BookRecommendation & {
  href: string | null;
};

/**
 * 추천 책들의 ISBN 을 한 번에 도서 정보(global_books)와 대조해 링크를 붙인다.
 *
 * 대조 조건은 오늘의 문장의 getBookInfoId 와 같다: 승인된 서점 책만.
 * (직접 등록 책은 등록한 사람에게만 보여서 링크로 보내면 404 가 난다)
 * 조회가 실패해도 추천 자체는 보여야 하므로, 로그만 남기고 담기 링크로 떨어진다.
 */
export const attachRecommendationHrefs = async (
  client: SupabaseClient,
  recommendations: BookRecommendation[] | null
): Promise<BookRecommendationWithHref[]> => {
  const rows = recommendations ?? [];
  const isbns = [...new Set(rows.map((r) => r.isbn).filter(Boolean))];

  const infoIdByIsbn = new Map<string, string>();
  if (isbns.length > 0) {
    const { data, error } = await client
      .from('global_books')
      .select('id, isbn')
      .in('isbn', isbns)
      .eq('review_status', 'approved')
      .or('source.is.null,source.neq.manual');

    if (error) {
      console.error('추천 책 도서 정보 대조 실패:', error.message);
    }
    for (const row of data ?? []) {
      // 같은 ISBN 이 여럿이면 먼저 온 것 하나만 쓴다
      if (row.isbn && !infoIdByIsbn.has(row.isbn)) {
        infoIdByIsbn.set(row.isbn, row.id);
      }
    }
  }

  return rows.map((row) => ({
    ...row,
    href: recommendationBookHref(
      row,
      row.isbn ? (infoIdByIsbn.get(row.isbn) ?? null) : null
    ),
  }));
};

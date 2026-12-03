import { TASTE_BOOK_ISBNS } from '@/entities/taste-test';

import { getShelfPicks } from '@/features/shelf-preview/api/getShelfPicks';

import 'server-only';

export type TasteCover = { src: string | null; fallbackSrc: string | null };

/**
 * 테스트 책 표지 — 홈 3권 고르기 24권 조회(getShelfPicks)를 그대로 쓴다.
 * 테스트 책은 그 24권 안에서만 골랐으니(tasteTest.test.ts) 새 조회가 없고 캐시(1시간)도 홈과 같이 쓴다.
 * 조회가 실패하면 빈 표 → 화면은 색 카드로 그린다.
 */
export const getTasteTestCovers = async (): Promise<
  Record<string, TasteCover>
> => {
  const picks = await getShelfPicks();
  return Object.fromEntries(
    picks
      .filter((p) => TASTE_BOOK_ISBNS.includes(p.book.isbn))
      .map((p) => [
        p.book.isbn,
        { src: p.coverSrc, fallbackSrc: p.coverFallback },
      ])
  );
};

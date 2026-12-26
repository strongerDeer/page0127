import { expect, it } from 'vitest';

import { storyPage } from './storyOrder';
it('공개 글 순으로 묶고 나머지는 최신순으로 유지하며 페이지 사이 중복이나 누락이 없다', () => {
  const books = Array.from({ length: 103 }, (_, i) => ({
    id: String(999 - i),
    created_at: '2026-01-01T00:00:00.' + Math.floor((999 - i) / 3) + '+00:00',
  }));
  for (const n of [0, 1, 8, 24, 37, 103]) {
    const featured = books
      .filter((_, i) => i % 2 === 0)
      .concat(books.filter((_, i) => i % 2 === 1))
      .reverse()
      .slice(0, n);
    const expected = [
      ...featured,
      ...books.filter((b) => !featured.includes(b)),
    ];
    for (let i = 0; i < 144; i += 24)
      expect(
        storyPage(books.slice(Math.max(0, i - n), i + 24), featured, i, 24)
      ).toEqual(expected.slice(i, i + 24));
  }
});

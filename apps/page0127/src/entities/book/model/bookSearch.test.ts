import { expect, it } from 'vitest';

import { buildTokenSearchFilters } from '@/shared/lib/tokenSearch';

import { BOOK_SEARCH_FIELDS, matchesLibraryBook } from './bookSearch';

const book = { title: '소년이 온다', author: '한강', publisher: '문학동네' };
it('제목·저자와 출판사의 부분 문자열을 찾고 빈 출판사는 무시한다', () => {
  for (const q of ['문학동네', '학동', '소년', '한강'])
    expect(matchesLibraryBook(book, q)).toBe(true);
  expect(matchesLibraryBook({ ...book, publisher: null }, '문학')).toBe(false);
  expect(matchesLibraryBook({ ...book, publisher: 'ABC' }, 'ab')).toBe(true);
  expect(matchesLibraryBook({ ...book, is_masked: true }, '문학')).toBe(false);
});
it('전체 도서 페이지와 API의 검색 필터는 각 검색어를 세 칸에서 모두 찾는다', () => {
  expect(buildTokenSearchFilters('한강 문학동네', BOOK_SEARCH_FIELDS)).toEqual(
    ['한강', '문학동네'].map((word) =>
      ['title', 'author', 'publisher']
        .map((c) => c + '.ilike."%' + word + '%"')
        .join(',')
    )
  );
});

import { expect, it } from 'vitest';

import { nextStep, pickCovers, type ReaderShelf } from './reader';

const empty: ReaderShelf = {
  rated: 0,
  reading: null,
  toRate: null,
  hasBooks: false,
  books: [],
  result: null,
};
const book = { id: 'abc', title: '첫 책', cover_image: '/a.webp' };

it('비회원과 첫 가입, 조회 실패 상태는 서로 다른 곳으로 간다', () => {
  expect(nextStep(null, null).href).toBe('/login?redirect=%2Fbooks%2Fadd');
  expect(nextStep('reader', empty).href).toBe('/books/add');
  expect(nextStep('reader', null).href).toBe('/reader');
});
it('회원은 자신의 기록으로만 이동하고 분석을 자동으로 실행하지 않는다', () => {
  const reading = { ...empty, hasBooks: true, reading: book };
  expect(nextStep('reader', reading).href).toBe('/reader/abc');
  const rate = { ...reading, rated: 3, toRate: { ...book, id: 'next' } };
  expect(nextStep('reader', rate).href).toBe('/reader/next');
  expect(nextStep('reader', rate).description).toContain('2권');
  expect(nextStep('reader', { ...rate, rated: 5 }).href).toBe('/reader');
  expect(
    nextStep('reader', {
      ...rate,
      result: { created_at: '2026-12-01', personality_type: '유형' },
    }).href
  ).toBe('/dashboard/taste-analysis');
});
it('근거 책을 먼저 두고 같은 도서·표지와 빈 이미지를 제외해 메인 5권과 이야기 3권을 채운다', () => {
  const books = Array.from({ length: 7 }, (_, i) => ({
    ...book,
    id: String(i),
    cover_image: i + '.webp',
  }));
  const extra = [
    book,
    { ...book, id: 'duplicate' },
    { ...book, id: 'empty', cover_image: null },
    ...books,
  ];
  expect(pickCovers([book], extra).map((b) => b.id)).toEqual([
    'abc',
    '0',
    '1',
    '2',
    '3',
  ]);
  expect(pickCovers([], extra, 3).map((b) => b.id)).toEqual(['abc', '0', '1']);
});

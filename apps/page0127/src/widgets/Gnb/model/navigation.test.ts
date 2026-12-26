import { expect, it } from 'vitest';

import { activeNavigation, navigation } from './navigation';
it('방문자에게는 공개 메뉴만 제공한다', () => {
  for (const mobile of [true, false])
    expect(
      navigation(false, 'ignored', mobile).map((item) => item.href)
    ).toEqual(['/blog', '/books/all', '/books/discover']);
});
it('회원은 모바일 중앙에서 등록하고 PC에서는 별도 버튼을 쓴다', () => {
  expect(navigation(true, 'reader', true).map((item) => item.href)).toEqual([
    '/blog',
    '/books/all',
    '/books/add',
    '/reader',
    '/books/discover',
  ]);
  expect(navigation(true, 'reader', false).map((item) => item.href)).toEqual([
    '/blog',
    '/books/all',
    '/reader',
    '/books/discover',
  ]);
  expect(
    navigation(true, null, true).some((item) => item.label === '내 서재')
  ).toBe(false);
});
it('상세 화면은 해당 메뉴만 강조한다', () => {
  expect(activeNavigation('/blog/book', '/blog')).toBe(true);
  expect(activeNavigation('/books/info/1', '/books/all')).toBe(true);
  expect(activeNavigation('/books/discover', '/books/all')).toBe(false);
  expect(activeNavigation('/reader2', '/reader')).toBe(false);
});

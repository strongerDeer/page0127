import { expect, it } from 'vitest';

import { activeNavigation, navigation } from './navigation';
it('방문자도 모바일 중앙에서 등록을 시작하고 공식 서재를 볼 수 있다', () => {
  expect(navigation(false, 'ignored', true).map((item) => item.href)).toEqual([
    '/blog',
    '/books/all',
    '/login?redirect=%2Fbooks%2Fadd',
    '/page0127',
    '/books/discover',
  ]);
  expect(navigation(false, null, false).map((item) => item.href)).toEqual([
    '/blog',
    '/books/all',
    '/page0127',
    '/books/discover',
  ]);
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
  expect(activeNavigation('/reader/quotes', '/reader')).toBe(true);
  expect(activeNavigation('/reader2', '/reader')).toBe(false);
});
it('모바일 책 이야기, 전체 도서, 공식 서재, 내 서재 아이콘을 구분한다', () => {
  const guest = navigation(false, null, true);
  const member = navigation(true, 'reader', true);
  expect(
    new Set([guest[0].icon, guest[1].icon, guest[3].icon, member[3].icon]).size
  ).toBe(4);
  expect(guest[0].icon).toBe(member[0].icon);
});

import { expect, it } from 'vitest';

import { bookLoginHref, loginContext } from './loginContext';
it('선택한 책의 한글과 특수문자를 표시하고 원래 책으로 돌아간다', () => {
  const id = '12345678-1234-1234-1234-123456789012';
  const params = new URLSearchParams({
    isbn: '123',
    title: '하늘 & 바다 + 1',
    fromBook: id,
  });
  expect(loginContext('/books/add?' + params)).toMatchObject({
    title: '『하늘 & 바다 + 1』',
    back: '/books/info/' + id,
  });
  expect(loginContext('/books/add?isbn=123&fromBook=//bad')?.back).toBe(
    '/books/all'
  );
});
it('비회원으로 이어 쓸 때도 방식·언어·쪽을 지킨다', () => {
  const next =
    '/typing/christmas-carol?lang=ko&resume=full&sheet=1-1#typing-start';
  expect(loginContext(next)?.back).toBe(next);
});
it('비회원 책 등록은 로그인 이유와 둘러보기 복귀를 안내한다', () => {
  expect(loginContext('/books/add')).toMatchObject({
    title: '책 등록',
    back: '/books/discover',
  });
});
it.each([
  '/settings',
  '//example.com/books/add?isbn=3',
  '/login',
  '/typing/little-prince',
])('일반 로그인은 그대로 둔다 %s', (next) => {
  expect(loginContext(next)).toBeNull();
});

it('도서 상세에서 로그인 및 취소 경로가 같은 책을 가리킨다', () => {
  const detail = '/books/info/12345678-1234-1234-1234-123456789012';
  const login = new URL(bookLoginHref(detail), 'https://page0127.com');
  expect(login.searchParams.get('redirect')).toBe(detail);
  expect(loginContext(detail)?.back).toBe(detail);
  for (const path of [
    '/books/all',
    detail + '/edit',
    '/books/info/abc',
    '//example.com' + detail,
  ]) {
    expect(bookLoginHref(path)).toBe('/login');
    expect(loginContext(path)).toBeNull();
  }
});

import { expect, it } from 'vitest';

import { loginContext } from './loginContext';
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
it.each([
  '/books/add',
  '/settings',
  '//example.com/books/add?isbn=3',
  '/login',
  '/typing/little-prince',
])('일반 로그인은 그대로 둔다 %s', (next) => {
  expect(loginContext(next)).toBeNull();
});

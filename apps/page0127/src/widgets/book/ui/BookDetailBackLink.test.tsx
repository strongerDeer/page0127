import { renderToStaticMarkup } from 'react-dom/server';

import { expect, it, vi } from 'vitest';

import { BookDetailBackLink } from './BookDetailLayout';

import type Link from 'next/link';
import type { ComponentProps } from 'react';

vi.mock('next/link', () => ({
  default: ({ children, href, prefetch }: ComponentProps<typeof Link>) => (
    <a href={String(href)} data-prefetch={String(prefetch)}>
      {children}
    </a>
  ),
}));

it('책 정보에서 전체 도서 링크는 바로 보이고 목록 요청은 조작할 때까지 기다린다', () => {
  const html = renderToStaticMarkup(
    <BookDetailBackLink href='/books/all'>전체 도서</BookDetailBackLink>
  );
  expect(html).toContain('href="/books/all"');
  expect(html).toContain('전체 도서');
  expect(html).toContain('data-prefetch="false"');
});

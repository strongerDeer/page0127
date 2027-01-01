import { renderToStaticMarkup } from 'react-dom/server';

import { expect, it } from 'vitest';

import { groupQuotesByBook } from '@/entities/quote/model/quoteShelf';

import { MyQuotesList } from './MyQuotesList';

it('여러 책에 문장이 있어도 AI 분석 없이 책별 문장 수와 상세 링크를 보여 준다', () => {
  const books = ['첫 책', '둘째 책'].map((title, index) => ({
    id: 'book-' + index,
    isbn: String(index),
    title,
    author: null,
    cover_image: null,
    created_at: '2027-01-01',
  }));
  const quotes = books.map(({ isbn, created_at }) => ({
    id: 'quote-' + isbn,
    isbn,
    created_at,
    page: null,
    text: '개인 문장 ' + isbn,
  }));
  const html = renderToStaticMarkup(
    <MyQuotesList username='reader' groups={groupQuotesByBook(quotes, books)} />
  );
  for (const book of books) {
    expect(html).toContain(book.title + ', 문장 1개');
    expect(html).toContain('/reader/' + book.id + '#my-quotes');
  }
  expect(html).not.toMatch(/개인 문장|문장 연결|OpenAI/);
});

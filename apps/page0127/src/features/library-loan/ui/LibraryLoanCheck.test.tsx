import { renderToStaticMarkup } from 'react-dom/server';

import { describe, expect, it } from 'vitest';

import { createTestBook } from '@/entities/book/model/createTestBook';

import { LibraryLoanResult } from './LibraryLoanCheck';

const book = createTestBook({
  isbn: '9788936434120',
  title: '소년이 온다',
  status: 'want_to_read',
});

describe('LibraryLoanResult', () => {
  it('빌릴 수 있는 권수와 책 링크, 전날 기준 안내를 보여 준다', () => {
    const html = renderToStaticMarkup(
      <LibraryLoanResult
        books={[book]}
        results={{ '9788936434120': { hasBook: true, loanAvailable: true } }}
        bookHref={() => '/me/book'}
      />
    );
    expect(html).toContain('지금 빌릴 수 있는 책 1권');
    expect(html).toContain('href="/me/book"');
    expect(html).toContain('어제 기준');
  });

  it('대출 중인 책은 따로 보여 주고 0권으로 센다', () => {
    const html = renderToStaticMarkup(
      <LibraryLoanResult
        books={[book]}
        results={{ '9788936434120': { hasBook: true, loanAvailable: false } }}
        bookHref={() => '/me/book'}
      />
    );
    expect(html).toContain('지금 빌릴 수 있는 책 0권');
    expect(html).toContain('대출 중');
  });
});

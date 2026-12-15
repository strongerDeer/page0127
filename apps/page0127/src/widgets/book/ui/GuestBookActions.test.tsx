import { renderToStaticMarkup } from 'react-dom/server';

import { expect, it, vi } from 'vitest';

import { BookInfoActionRow } from './BookInfoActionRow';
import { BookInfoBackLink, BookInfoOwnerCard } from './BookInfoOwnerCard';
import {
  BookInfoActions,
  BookInfoMyMemo,
  BookInfoReaders,
} from './BookInfoPersonal';

import type { LibraryActionBook } from './AddToLibraryButton';

vi.mock('next/navigation', () => ({
  useRouter: () => ({}),
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock('@/entities/user', () => ({
  useCurrentUserContext: () => ({ currentUser: null }),
}));

it('직접 방문한 손님은 개인화 쿼리나 회원용 mutation 없이 목록과 기록 링크를 쓸 수 있다', () => {
  // QueryClientProvider 없이 렌더해 불필요한 구독이 다시 생기면 테스트가 실패한다.
  const book = { isbn: '1234', title: '책' } as LibraryActionBook;
  const html = renderToStaticMarkup(
    <>
      <BookInfoBackLink isbn={book.isbn} />
      <BookInfoOwnerCard isbn={book.isbn} />
      <BookInfoActions book={book} />
      <BookInfoReaders isbn={book.isbn} publicTotal={3} />
      <BookInfoMyMemo isbn={book.isbn} />
    </>
  );
  expect(html).toContain('전체 도서');
  expect(html).toContain('읽고 싶어요');
  expect(html).toContain('/books/add?isbn=1234');
  expect(html).toContain('3명');
});

it('다른 사람의 서재에서 로그인 후 돌아올 주소에는 공용 도서 ID만 쓴다', () => {
  const book = {
    id: 'other-record',
    isbn: '1234',
    title: '책',
  } as LibraryActionBook;
  const render = (catalogId: string | null) =>
    renderToStaticMarkup(
      <BookInfoActionRow
        book={book}
        catalogId={catalogId}
        showPurchase={false}
        membershipOnly
      />
    );
  expect(render('catalog')).toContain('fromBook=catalog');
  expect(render(null)).not.toContain('fromBook=');
});

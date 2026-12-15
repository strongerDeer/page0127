import { renderToStaticMarkup } from 'react-dom/server';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { expect, it, vi } from 'vitest';

import { bookInfoMeKey } from '../model/bookInfoMe';
import { BookInfoActions } from './BookInfoPersonal';

import type { LibraryRecord } from '../model/bookInfoMe';
import type { LibraryActionBook } from './AddToLibraryButton';

vi.mock('next/navigation', () => ({ useRouter: () => ({}) }));
vi.mock('@/entities/user', () => ({
  useCurrentUserContext: () => ({ currentUser: { id: 'viewer' } }),
}));

const renderActions = (
  record: LibraryRecord | null,
  isInLibrary = !!record,
  membershipOnly = false
) => {
  const client = new QueryClient();
  const book = {
    id: 'catalog',
    isbn: '1234',
    title: '책',
  } as LibraryActionBook;
  const key = bookInfoMeKey(book.isbn, 'viewer');
  client.setQueryData(membershipOnly ? [...key, 'membership'] : key, {
    isInLibrary,
    record,
    myBook: null,
    readers: { items: [], total: 0 },
  });
  return renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <BookInfoActions book={book} membershipOnly={membershipOnly} />
    </QueryClientProvider>
  );
};

it.each([
  ['want_to_read', '읽고 싶어요'],
  ['reading', '읽는 중'],
  ['completed', '완독'],
] as const)(
  '%s 기록은 상태를 표시하고 바로 수정할 수 있다',
  (status, label) => {
    const html = renderActions({ id: 'mine', status });
    expect(html).not.toContain('aria-label=');
    expect(html).toContain('>수정<');
    expect(html).toContain(`>${label}<`);
    expect(html).toContain('aria-haspopup="dialog"');
    expect(html).not.toContain(' disabled=');
    expect(html).not.toContain('/books/add');
  }
);

it('다른 사람의 서재에서도 내 상태를 보여준다', () => {
  expect(
    renderActions({ id: 'mine', status: 'reading' }, true, true)
  ).toContain('>읽는 중<');
});

it('조회에 실패했을 때 중복 담기 대신 재시도를 제공한다', () => {
  const html = renderActions(null, true);
  expect(html).toContain('서재 상태 다시 확인');
  expect(html).not.toContain('읽고 싶어요');
});

it('내 서재에 없는 책은 담기와 기록하기를 유지한다', () => {
  const html = renderActions(null);
  expect(html).toContain('읽고 싶어요');
  expect(html).toContain('/books/add?isbn=1234');
});

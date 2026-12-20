import type { Book } from '../types';

export const BOOK_SEARCH_FIELDS = ['title', 'author', 'publisher'] as const;

export function matchesLibraryBook(
  book: Pick<Book, (typeof BOOK_SEARCH_FIELDS)[number] | 'is_masked'>,
  query: string
) {
  if (!query) return true;
  return BOOK_SEARCH_FIELDS.some(
    (field) =>
      !(field === 'publisher' && book.is_masked) &&
      book[field]?.toLowerCase().includes(query)
  );
}

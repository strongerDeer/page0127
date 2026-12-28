import { verifiedBookSeries } from '@/entities/book/model/verifiedBookSeries';

import type { Book } from '@/entities/book';

const korean = new Intl.Collator('ko', { numeric: true, sensitivity: 'base' });

function compareNames(a?: string, b?: string) {
  if (!a) return b ? 1 : 0;
  if (!b) return -1;
  return korean.compare(a, b);
}

function catalogName(book: Book, field: 'author' | 'publisher') {
  return book.is_masked ? undefined : book[field]?.trim().normalize('NFC');
}

export function sortLibraryByCatalog(
  books: Book[],
  field: 'author' | 'publisher' | 'series'
): Book[] {
  if (field === 'series') {
    return books
      .map((book) => ({
        book,
        series: book.is_masked ? undefined : verifiedBookSeries(book.isbn),
        publisher: catalogName(book, 'publisher'),
      }))
      .sort((a, b) => {
        const bySeries = compareNames(a.series?.name, b.series?.name);
        if (bySeries !== 0) return bySeries;

        if (!a.series && !b.series) {
          return compareNames(a.publisher, b.publisher);
        }

        return (
          (a.series?.volume ?? Number.MAX_SAFE_INTEGER) -
          (b.series?.volume ?? Number.MAX_SAFE_INTEGER)
        );
      })
      .map(({ book }) => book);
  }

  return books
    .map((book) => ({
      book,
      name: catalogName(book, field),
    }))
    .sort((a, b) => compareNames(a.name, b.name))
    .map(({ book }) => book);
}

import {
  catalogBookSeries,
  catalogEditionLinks,
} from '@/entities/book/model/catalogBookSeries';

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
    const groupNames = new Map<string, string>();
    const editions = new Map<string, string | null>();
    const entries = books.map((book) => ({
      book,
      series: catalogBookSeries(book),
      publisher: catalogName(book, 'publisher'),
    }));
    const revisionLinks = catalogEditionLinks(
      entries.map(({ series }) => series)
    );
    for (const { series } of entries) {
      if (series?.alias && series.hasProviderId) {
        const previous = editions.get(series.alias);
        editions.set(
          series.alias,
          previous === undefined || previous === series.key ? series.key : null
        );
      }
    }
    for (const { series } of entries) {
      if (!series) continue;
      if (series.alias && !series.hasProviderId) {
        series.key = editions.get(series.alias) ?? series.key;
      }
      series.key = revisionLinks.get(series.key) ?? series.key;
      if (!groupNames.has(series.key) || series.edition?.revised === false)
        groupNames.set(series.key, series.name);
    }
    return entries
      .sort((a, b) => {
        if (!a.series || !b.series) {
          if (a.series) return -1;
          if (b.series) return 1;
          return compareNames(a.publisher, b.publisher);
        }
        if (a.series.key !== b.series.key) {
          return (
            compareNames(
              groupNames.get(a.series.key),
              groupNames.get(b.series.key)
            ) || a.series.key.localeCompare(b.series.key)
          );
        }
        return (
          (a.series.volume ?? Number.MAX_SAFE_INTEGER) -
          (b.series.volume ?? Number.MAX_SAFE_INTEGER)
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

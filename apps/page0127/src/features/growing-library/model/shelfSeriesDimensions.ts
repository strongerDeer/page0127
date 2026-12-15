import { estimateShelfHeight } from './toShelfBook';

import type { CatalogBookDimensions } from './toShelfBook';
import type { Book } from '@/entities/book';

export type ShelfSeriesBook = Pick<
  Book,
  'isbn' | 'title' | 'author' | 'publisher'
>;

const normalize = (value: string | null) =>
  (value ?? '').normalize('NFKC').trim().replace(/\s+/gu, ' ').toLowerCase();

const volumeOf = (book: ShelfSeriesBook) => {
  const title = normalize(book.title).replace(/\s*\((?:완결|완)\)$/u, '');
  const author = normalize(book.author);
  const publisher = normalize(book.publisher);
  const suffix =
    /(?:\s+(?:제\s*)?(\d{1,3})\s*권?|\s*제?\s*(\d{1,3})\s*권)$/u.exec(title);
  if (!suffix || !author || !publisher) return null;

  const series = title.slice(0, suffix.index).trim();
  const volume = Number(suffix[1] ?? suffix[2]);
  if (!series || !volume) return null;

  return { key: JSON.stringify([series, author, publisher]), volume };
};

const agreedSize = (sizes: readonly (number | null | undefined)[]) => {
  const known = new Set(
    sizes.filter((size): size is number => !!size && size > 0)
  );
  return known.size === 1 ? [...known][0] : undefined;
};

const commonCatalogFormat = (sizes: readonly (CatalogBookDimensions | undefined)[]) => {
  const formats = new Map<string, { width_mm: number; height_mm: number; count: number }>();
  for (const size of sizes) {
    if (!size?.width_mm || !size.height_mm) continue;
    const key = `${size.width_mm}:${size.height_mm}`;
    formats.set(key, {
      width_mm: size.width_mm,
      height_mm: size.height_mm,
      count: (formats.get(key)?.count ?? 0) + 1,
    });
  }
  const [first, next] = [...formats.values()].sort((a, b) => b.count - a.count);
  return first && first.count > (next?.count ?? 0) ? first : undefined;
};

/** 같은 시리즈에서 확인된 가로·세로 치수로 빈 값만 보완한다. 두께는 각 권의 값을 그대로 쓴다. */
export const withSeriesDimensions = (
  books: readonly ShelfSeriesBook[],
  catalog: ReadonlyMap<string, CatalogBookDimensions>
): Map<string, CatalogBookDimensions> => {
  const series = new Map<string, Map<string, number>>();
  for (const book of books) {
    const { isbn } = book;
    if (!isbn || isbn.startsWith('private-')) continue;
    const volume = volumeOf(book);
    if (!volume) continue;
    const volumes = series.get(volume.key) ?? new Map<string, number>();
    volumes.set(isbn, volume.volume);
    series.set(volume.key, volumes);
  }

  const dimensions = new Map(catalog);
  for (const [key, volumes] of series) {
    if (new Set(volumes.values()).size < 2) continue;
    const measured = [...volumes.keys()].map((isbn) => catalog.get(isbn));
    const width = agreedSize(measured.map((size) => size?.width_mm));
    const height = agreedSize(measured.map((size) => size?.height_mm));
    const common = commonCatalogFormat(measured);

    for (const isbn of volumes.keys()) {
      const size = catalog.get(isbn);
      // Keep measurements per ISBN. A missing record may use the most common
      // observed pair, provided its existing measurement agrees with that pair.
      const compatible = size?.width_mm != null || size?.height_mm != null
        ? commonCatalogFormat(measured.filter((candidate) =>
            candidate &&
            (size.width_mm == null || candidate.width_mm === size.width_mm) &&
            (size.height_mm == null || candidate.height_mm === size.height_mm)
          ))
        : common;
      const bookWidth = size?.width_mm ?? compatible?.width_mm ?? width;
      dimensions.set(isbn, {
        width_mm: bookWidth ?? null,
        height_mm: size?.height_mm ?? compatible?.height_mm ?? height ?? estimateShelfHeight(key, bookWidth),
        thickness_mm: size?.thickness_mm ?? null,
      });
    }
  }
  return dimensions;
};

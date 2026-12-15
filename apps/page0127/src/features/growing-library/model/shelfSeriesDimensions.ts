import { shelfHeightMm } from '@/entities/book/model/shelfHeight';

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

// 동률일 때는 큰 쪽을 택해 서재 정렬 순서가 바뀌어도 같은 결과를 낸다.
const mostFrequentSize = (sizes: readonly (number | null | undefined)[]) => {
  const counts = new Map<number, number>();
  let best: number | null = null;
  let maxCount = 0;
  for (const size of sizes) {
    if (!size || !Number.isFinite(size) || size <= 0) continue;
    const count = (counts.get(size) ?? 0) + 1;
    counts.set(size, count);
    if (count > maxCount || (count === maxCount && size > (best ?? 0))) {
      best = size;
      maxCount = count;
    }
  }
  return best;
};

/** 같은 판본의 표시 높이만 통일한다. 가로와 두께는 권별 기록을 우선한다. */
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
  for (const volumes of series.values()) {
    if (new Set(volumes.values()).size < 2) continue;
    const measured = [...volumes.keys()].map((isbn) => catalog.get(isbn));
    const height = mostFrequentSize(measured.map((size) => size?.height_mm));
    const width = mostFrequentSize(
      measured.map((size) =>
        !height || size?.height_mm === height ? size?.width_mm : null
      )
    );
    // 높이가 전혀 없을 때만 시리즈 대표 너비로 높이를 추정한다.
    const displayHeight =
      height ??
      (width ? shelfHeightMm({ width_mm: width, height_mm: null }) : null);

    for (const isbn of volumes.keys()) {
      const size = catalog.get(isbn);
      dimensions.set(isbn, {
        width_mm: size?.width_mm ?? width,
        height_mm: displayHeight,
        thickness_mm: size?.thickness_mm ?? null,
      });
    }
  }
  return dimensions;
};

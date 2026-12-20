import {
  type CatalogBookDimensions,
  editionDimensions,
  positive,
} from '@/entities/book/model/shelfDimensions';
import {
  mostFrequentSize,
  shelfHeightMm,
} from '@/entities/book/model/shelfHeight';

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

const unique = (values: (number | null | undefined)[]) => {
  const sizes = new Set(values.map(positive).filter(Boolean));
  return sizes.size === 1 ? [...sizes][0] : undefined;
};

/** 시리즈의 표시 높이는 통일하되 두께는 원본 판형이 맞는 권에서만 보완한다. */
export const withSeriesDimensions = (
  books: readonly ShelfSeriesBook[],
  catalog: ReadonlyMap<string, CatalogBookDimensions>
): Map<string, CatalogBookDimensions> => {
  const groups = new Map<string, Map<string, number>>();
  const known = new Map(catalog);
  for (const book of books) {
    const { isbn } = book;
    if (!isbn || isbn.startsWith('private-')) continue;
    const size = editionDimensions(isbn, catalog.get(isbn));
    if (size) known.set(isbn, size);
    const volume = volumeOf(book);
    if (!volume) continue;
    const group = groups.get(volume.key) ?? new Map<string, number>();
    group.set(isbn, volume.volume);
    groups.set(volume.key, group);
  }
  const result = new Map(known);
  for (const group of groups.values()) {
    if (new Set(group.values()).size < 2) continue;
    // 기존 서재의 대표 높이를 유지한다. ISBN 누락 보완분은 카탈로그 높이가 없을 때만 참고한다.
    const isbns = [...group.keys()];
    const representative =
      mostFrequentSize(isbns.map((id) => catalog.get(id)?.height_mm)) ??
      mostFrequentSize(isbns.map((id) => known.get(id)?.height_mm));
    const seriesHeight =
      representative ??
      shelfHeightMm({
        width_mm: mostFrequentSize(isbns.map((id) => known.get(id)?.width_mm)),
        height_mm: null,
      });
    const sources = [...group].flatMap(([isbn, volume]) => {
      const size = known.get(isbn);
      return size && positive(size.width_mm) && positive(size.height_mm)
        ? [{ ...size, volume }]
        : [];
    });
    for (const [isbn, volume] of group) {
      const size = known.get(isbn);
      result.set(isbn, {
        width_mm: null,
        height_mm: null,
        thickness_mm: null,
        ...size,
        seriesHeight,
      });
      const width = positive(size?.width_mm),
        height = positive(size?.height_mm);
      if (
        width &&
        height &&
        (positive(size?.thickness_mm) || size?.seriesThickness)
      )
        continue;
      const peers = sources.filter(
        (p) =>
          p.volume !== volume &&
          (!width || p.width_mm === width) &&
          (!height || p.height_mm === height)
      );
      if (!peers.length) continue;
      const w = width ?? unique(peers.map((p) => p.width_mm));
      const h = height ?? unique(peers.map((p) => p.height_mm));
      if (!w || !h) continue;
      const measured = peers.filter((p) => positive(p.thickness_mm));
      const thickness =
        new Set(measured.map((p) => p.volume)).size >= 2
          ? unique(measured.map((p) => p.thickness_mm))
          : undefined;
      result.set(isbn, {
        seriesHeight,
        width_mm: w,
        height_mm: h,
        thickness_mm: size?.thickness_mm ?? null,
        ...(thickness && !positive(size?.thickness_mm)
          ? { seriesThickness: thickness }
          : {}),
      });
    }
  }
  return result;
};

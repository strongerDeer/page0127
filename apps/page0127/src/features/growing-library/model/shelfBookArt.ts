import type { ShelfBook } from './shelfLayout';

export const shelfBookArt = (book: ShelfBook) => {
  const sources = [
    { src: book.art, kind: book.kind },
    { src: book.fallbackArt, kind: book.kind },
    { src: book.detail?.cover, kind: 'cover' },
    { src: book.detail?.coverFallback, kind: 'cover' },
  ] as const;

  const seen = new Set<string>();
  return sources.flatMap(({ src, kind }) => {
    if (!src || seen.has(src)) return [];
    seen.add(src);
    return [{ src, kind }];
  });
};

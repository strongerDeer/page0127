import { numberedSeriesVolume } from '@/entities/book/model/seriesKey';

import type { Book } from '@/entities/book';

type Series = { books: Book[]; volumes: Set<number> };

/** 공개 완독을 오래된 순으로 받아, 가장 많이 읽은 한 시리즈만 반환한다. 동률이면 그 권수에 먼저 도달한 쪽을 고른다. */
export const leadingSeriesVolumes = (completed: Book[]): Book[] => {
  const groups = new Map<string, Series>();
  const seenIsbns = new Set<string>();
  let leading: Book[] = [];

  for (const book of completed) {
    const numbered = numberedSeriesVolume(book.title, book.author);
    if (!numbered) continue;
    if (book.isbn && seenIsbns.has(book.isbn)) continue;
    if (book.isbn) seenIsbns.add(book.isbn);

    const { key, volume, explicit } = numbered;
    const group = groups.get(key) ?? { books: [], volumes: new Set<number>() };
    groups.set(key, group);
    if (group.volumes.has(volume)) continue;

    group.volumes.add(volume);
    group.books.push(book);
    // 단독으로 등장한 맨 끝 숫자는 시리즈라는 근거가 부족하다.
    if (
      (explicit || group.books.length > 1) &&
      group.books.length > leading.length
    ) {
      leading = group.books;
    }
  }
  return leading;
};

import { mapThumb } from '@/entities/story/model/mapThumb';
import { storyMapPath } from '@/entities/story/model/paths';

import type { Book } from '@/entities/book';
import type { StorySummary } from '@/entities/story';

export type ReadingMapLinks = Record<string, string>;

// ISBN으로 연결하되 클라이언트에는 실제로 읽는 중인 책의 기록 ID와 주소만 보낸다.
export const readingMapLinks = (
  books: Pick<Book, 'id' | 'isbn' | 'status'>[],
  stories: Pick<StorySummary, 'bookIsbn' | 'mapImage' | 'mapCards' | 'slug'>[]
): ReadingMapLinks => {
  const byIsbn = new Map<string, string>();
  for (const story of stories) {
    const isbn = story.bookIsbn;
    if (isbn && !byIsbn.has(isbn) && mapThumb(story)) {
      byIsbn.set(isbn, storyMapPath(story.slug));
    }
  }
  const links: ReadingMapLinks = {};
  for (const book of books) {
    if (book.status !== 'reading' || !book.isbn) continue;
    const href = byIsbn.get(book.isbn);
    if (href) links[book.id] = href;
  }
  return links;
};

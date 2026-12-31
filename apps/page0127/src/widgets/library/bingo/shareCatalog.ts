import { getBookDetail } from '@/shared/api/book';

import type { Cover } from './board';

// Resolve the exact edition on the public provider. An approved manual
// listing, a missing edition or an unavailable provider stays hidden.
export async function loadShareCatalog(isbns: string[], signal: AbortSignal) {
  const covers = new Map<string, Cover>();
  for (let start = 0; start < isbns.length && !signal.aborted; start += 6) {
    await Promise.all(
      isbns.slice(start, start + 6).map(async (isbn) => {
        const book = await getBookDetail(isbn, signal, 'cover').catch(
          () => null
        );
        if (book?.source !== 'yes24' || book.isbn !== isbn) return;
        covers.set(isbn, {
          title: book.title,
          cover_image: book.coverImage,
          provider_item_id: book.providerItemId,
        });
      })
    );
  }
  return covers;
}

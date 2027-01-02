import {
  countShelf,
  dedupeReadings,
  maskPrivateBooks,
  mergeByCompletedDate,
  toShelfBookKey,
} from '@/entities/book';

import { toShareCardInfo } from './shareCard';

import type { Book } from '@/entities/book';
import type { PrivateBookRow } from '@/entities/book/model/maskPrivateBook';

type RoomAudience = 'owner' | 'visitor';

/** Project private rows before returning anything that can reach the visitor UI. */
export const roomReadingData = ({
  books,
  privateRows,
  ownerId,
  ownerName,
  audience,
  year,
}: {
  books: Book[];
  privateRows: (PrivateBookRow & { id: string })[];
  ownerId: string;
  ownerName: string;
  audience: RoomAudience;
  year: number;
}) => {
  const wanted = books
    .filter((book) =>
      book.status === 'want_to_read' && (audience === 'owner' || book.is_public === true)
    )
    .sort((a, b) => a.created_at.localeCompare(b.created_at));
  const allFetched = books.filter((book) => book.status === 'completed');
  const publicReadings = allFetched.filter((book) => book.is_public === true);
  const detailedReadings = audience === 'owner' ? allFetched : publicReadings;
  const hiddenReadings = audience === 'visitor' ? privateRows : [];
  const publicKeys = new Set(publicReadings.map(toShelfBookKey));
  const masked = maskPrivateBooks(
    hiddenReadings.filter((book) => !publicKeys.has(toShelfBookKey(book))),
    ownerId
  );
  const completed = dedupeReadings(
    mergeByCompletedDate(detailedReadings, masked)
  );
  const counts = countShelf(
    [
      ...detailedReadings,
      ...hiddenReadings.map((book) => ({ ...book, category: null })),
    ],
    year
  );
  const card = {
    ...toShareCardInfo(ownerName, completed, year),
    totalCount: counts.totalBooks,
    yearCount: counts.yearBooks,
  };
  return {
    wanted,
    completed,
    card,
    // A private reread must not replace a public reading in a shared export.
    publicCompleted: dedupeReadings(publicReadings),
    publicShelf: countShelf(publicReadings, year),
  };
};

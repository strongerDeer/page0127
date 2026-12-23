import {
  calculateBookStats,
  calculateReadingBalance,
  countShelf,
  dedupeReadings,
  filterBooksByLibraryYear,
  maskPrivateBooks,
  mergeByCompletedDate,
  toShelfBookKey,
} from '@/entities/book';
import { calculateOverallStats } from '@/entities/book/api/getOverallStats';

import { toShareCardInfo } from './shareCard';

import type { OverallStats, ReadingBalance } from '@/entities/book';
import type { Book } from '@/entities/book';
import type { PrivateBookRow } from '@/entities/book/model/maskPrivateBook';
import type { ReadingGoal } from '@/entities/profile/types';

type RoomAudience = 'owner' | 'visitor';
type RoomRatingRow = Pick<
  OverallStats['ratingDistribution'][number],
  'rating' | 'is_life_book' | 'count'
>;

export type RoomReadingData = {
  scope: 'all' | 'public';
  lifetimeCount: number;
  overall: OverallStats;
  ratings: RoomRatingRow[];
  balance: ReadingBalance;
  goals: ReadingGoal[];
  years: {
    year: number;
    monthly: number[];
    ratings: RoomRatingRow[];
  }[];
};

const roomRatingRows = (books: readonly Book[]): RoomRatingRow[] => {
  const counts = new Map<number, number>();
  let lifeBooks = 0;
  for (const { rating, is_life_book } of books) {
    const score = rating ?? 0;
    counts.set(score, (counts.get(score) ?? 0) + 1);
    if (is_life_book) lifeBooks += 1;
  }
  return [
    { rating: 5, is_life_book: true, count: lifeBooks },
    ...[5, 4, 3, 2, 1, 0].map((rating) => ({
      rating,
      is_life_book: false,
      count: counts.get(rating) ?? 0,
    })),
  ];
};

const readingDetails = (
  completed: Book[],
  goals: ReadingGoal[],
  currentYear: number,
  scope: RoomReadingData['scope'],
  lifetimeCount: number
): RoomReadingData => {
  const overall = calculateOverallStats(completed);
  const unique = dedupeReadings(completed);
  return {
    scope,
    lifetimeCount,
    overall,
    ratings: roomRatingRows(unique),
    goals,
    balance: calculateReadingBalance(unique),
    years: overall.yearlyTrend.map(({ year }) => {
      // Filter first so a later reread does not replace an earlier year's score.
      const readings = dedupeReadings(filterBooksByLibraryYear(completed, year, currentYear));
      const stats = calculateBookStats(readings, null, currentYear);
      return {
        year,
        monthly: Array.from(
          { length: 12 },
          (_, month) =>
            stats.monthlyReading.find((point) => point.month === month + 1)
              ?.count ?? 0
        ),
        ratings: roomRatingRows(readings),
      };
    }),
  };
};

/** Project private rows before returning anything that can reach the visitor UI. */
export const roomReadingData = ({
  books,
  privateRows,
  ownerId,
  ownerName,
  audience,
  goals,
  year,
}: {
  books: Book[];
  privateRows: (PrivateBookRow & { id: string })[];
  ownerId: string;
  ownerName: string;
  audience: RoomAudience;
  goals: ReadingGoal[];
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
    statistics: readingDetails(
      detailedReadings,
      goals,
      year,
      audience === 'owner' ? 'all' : 'public',
      card.totalCount
    ),
  };
};

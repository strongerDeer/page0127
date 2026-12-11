import {
  calculateBookStats,
  calculateReadingBalance,
  countShelf,
  dedupeReadings,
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

export type RoomReadingData = {
  scope: 'all' | 'public';
  lifetimeCount: number;
  overall: OverallStats;
  balance: ReadingBalance;
  goals: ReadingGoal[];
  years: {
    year: number;
    monthly: number[];
    ratings: Pick<
      OverallStats['ratingDistribution'][number],
      'rating' | 'is_life_book' | 'count'
    >[];
  }[];
};

const readingDetails = (
  completed: Book[],
  goals: ReadingGoal[],
  currentYear: number,
  scope: RoomReadingData['scope'],
  lifetimeCount: number
): RoomReadingData => {
  const overall = calculateOverallStats(completed);
  return {
    scope,
    lifetimeCount,
    overall,
    goals,
    balance: calculateReadingBalance(dedupeReadings(completed)),
    years: overall.yearlyTrend.map(({ year }) => {
      const stats = calculateBookStats(completed, year, currentYear);
      return {
        year,
        monthly: Array.from(
          { length: 12 },
          (_, month) =>
            stats.monthlyReading.find((point) => point.month === month + 1)
              ?.count ?? 0
        ),
        ratings: stats.ratingReading,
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
  const allFetched = books.filter((book) => book.status === 'completed');
  const publicReadings = allFetched.filter((book) => book.is_public);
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
    completed,
    card,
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

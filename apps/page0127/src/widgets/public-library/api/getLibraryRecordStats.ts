import { mapToMainCategory } from '@/shared/lib/categoryMapper';

import {
  calculateBookStats,
  calculateReadingBalance,
  dedupeReadings,
  filterBooksByLibraryYear,
  getLibraryYears,
  maskPrivateBooks,
} from '@/entities/book';
import { calculateOverallStats } from '@/entities/book/api/getOverallStats';

import type { Book, BookStats, ReadingBalance } from '@/entities/book';
import type { PrivateCompletedBookRow } from '@/entities/book/api/getMaskedPrivateBooks';

import 'server-only';

type YearRecordStats = Pick<BookStats, 'ratingReading' | 'averageRating'> & {
  balance: ReadingBalance;
};

export type VisitorRecordStats = {
  balance: ReadingBalance;
  years: Record<number, YearRecordStats>;
};

export const getLibraryRecordStats = (
  completed: Book[],
  privateRows: PrivateCompletedBookRow[],
  ownerId: string,
  currentYear: number
) => {
  const overallStats = calculateOverallStats(completed);
  const maskedBooks = maskPrivateBooks(privateRows, ownerId);
  if (privateRows.length === 0) {
    return { overallStats, maskedBooks };
  }

  // Keep actual identifiers and private per-book numbers on the server. The
  // visitor gets masked rows for the calendar and separate aggregate charts.
  const readings = completed.concat(
    privateRows.map((row, index) => ({
      ...maskedBooks[index],
      id: row.id,
      isbn: row.isbn,
      category: mapToMainCategory(row.category),
      rating: row.rating,
      page_count: row.page_count,
    }))
  );
  const combined = calculateOverallStats(readings);
  const { totalPages, averagePagesPerDay, estimatedHours, estimatedDays } =
    combined.journey;

  const getYearBooks = (year: number) =>
    dedupeReadings(filterBooksByLibraryYear(readings, year, currentYear));
  const visitorRecordStats: VisitorRecordStats = {
    balance: calculateReadingBalance(dedupeReadings(readings)),
    years: Object.fromEntries(
      getLibraryYears(readings, currentYear).map((year) => {
        const yearBooks = getYearBooks(year);
        const { ratingReading, averageRating } = calculateBookStats(
          yearBooks,
          null,
          currentYear
        );
        return [
          year,
          {
            ratingReading,
            averageRating,
            balance: calculateReadingBalance(yearBooks, getYearBooks(year - 1)),
          },
        ];
      })
    ),
  };

  return {
    maskedBooks,
    visitorRecordStats,
    overallStats: {
      yearlyTrend: combined.yearlyTrend,
      ratingDistribution: combined.ratingDistribution,
      journey: {
        ...overallStats.journey,
        totalPages,
        averagePagesPerDay,
        estimatedHours,
        estimatedDays,
      },
    },
  };
};

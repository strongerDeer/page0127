import { mapToMainCategory } from '@/shared/lib/categoryMapper';

import {
  calculateBookStats,
  calculateReadingBalance,
  dedupeReadings,
  filterBooksByLibraryYear,
  getCompletedYear,
  getLibraryYears,
  maskPrivateBooks,
} from '@/entities/book';
import { calculateOverallStats } from '@/entities/book/api/getOverallStats';

import type { Book, BookStats, ReadingBalance } from '@/entities/book';
import type { PrivateCompletedBookRow } from '@/entities/book/api/getMaskedPrivateBooks';

import 'server-only';

type YearRecordStats = Pick<BookStats, 'ratingReading' | 'averageRating'> & {
  totalPages?: number;
  balance: ReadingBalance;
};

export type VisitorRecordStats = {
  balance: ReadingBalance;
  calendarPagesByMonth: Record<string, number>;
  years: Record<number, YearRecordStats>;
  shelfOverlap?: { all: string[]; yearly: string[] };
};

const findMaskedShelfOverlap = (
  publicBooks: Book[],
  privateRows: PrivateCompletedBookRow[],
  maskedBooks: Book[]
) => {
  const publicYearsByIsbn = new Map<string, Set<number | null>>();
  for (const book of publicBooks) {
    if (!book.isbn) continue;
    const years = publicYearsByIsbn.get(book.isbn) ?? new Set();
    years.add(getCompletedYear(book));
    publicYearsByIsbn.set(book.isbn, years);
  }

  // Keep the public copy without sending its ID or matching ISBN for the
  // private row. A year with no public read keeps its masked copy.
  const all: string[] = [];
  const yearly: string[] = [];
  privateRows.forEach((row, index) => {
    const publicYears = publicYearsByIsbn.get(row.isbn);
    if (!publicYears) return;
    const maskedId = maskedBooks[index].id;
    all.push(maskedId);
    if (publicYears.has(getCompletedYear(row))) yearly.push(maskedId);
  });
  return all.length > 0 ? { all, yearly } : undefined;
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
  // Match the calendar's dated completion records, including individual rereads.
  const calendarPagesByMonth: Record<string, number> = {};
  for (const book of readings) {
    if (!book.completed_date) continue;
    const month = book.completed_date.slice(0, 7);
    calendarPagesByMonth[month] =
      (calendarPagesByMonth[month] ?? 0) + (book.page_count ?? 0);
  }

  const visitorRecordStats: VisitorRecordStats = {
    calendarPagesByMonth,
    balance: calculateReadingBalance(dedupeReadings(readings)),
    shelfOverlap: findMaskedShelfOverlap(completed, privateRows, maskedBooks),
    years: Object.fromEntries(
      getLibraryYears(readings, currentYear).map((year) => {
        const yearBooks = getYearBooks(year);
        const { ratingReading, averageRating, totalPages } = calculateBookStats(
          yearBooks,
          null,
          currentYear
        );
        return [
          year,
          {
            ratingReading,
            averageRating,
            totalPages,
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

import { describe, expect, it, vi } from 'vitest';

import { calculateBookStats } from '@/entities/book';
import { createTestBook } from '@/entities/book/model/createTestBook';

import { excludeMaskedShelfDuplicates } from '../model/visitorLibraryBooks';
import { getLibraryRecordStats } from './getLibraryRecordStats';

vi.mock('server-only', () => ({}));

describe('getLibraryRecordStats', () => {
  it('counts private reading by year, rating and broad category without exposing the rows', () => {
    const privateBook = createTestBook({
      id: 'private-record-id',
      isbn: 'private-original-isbn',
      title: 'A private book title',
      is_public: false,
      completed_date: '2026-12-08',
      category: '국내도서>사회과학>세부분류',
      page_count: 240,
      rating: 4,
      is_life_book: true,
    });
    const result = getLibraryRecordStats(
      [],
      [privateBook],
      privateBook.user_id,
      2026
    );

    expect(result.overallStats.yearlyTrend).toEqual([{ year: 2026, count: 1 }]);
    expect(result.overallStats.ratingDistribution).toContainEqual(
      expect.objectContaining({ rating: 4, is_life_book: false, count: 1 })
    );
    expect(result.overallStats.journey).toMatchObject({
      totalPages: 240,
      estimatedHours: 4,
      lifeBookCount: 0,
    });
    expect(result.visitorRecordStats?.balance.ranked[0]).toMatchObject({
      category: '사회/역사',
      count: 1,
    });
    expect(result.visitorRecordStats?.years[2026].averageRating).toBe(4);
    expect(result.maskedBooks[0]).toMatchObject({
      title: '비공개 도서',
      category: null,
      rating: null,
      page_count: null,
      cover_image: null,
    });
    const payload = JSON.stringify(result);
    expect(payload).not.toMatch(
      /private-record-id|private-original-isbn|A private book title|세부분류/
    );
  });
  it('counts mixed public and private rereads once and preserves the year without a public reading', () => {
    const first = createTestBook({
      id: 'first',
      isbn: 'reread-isbn',
      completed_date: '2025-10-20',
      page_count: 200,
      is_public: true,
    });
    const sameYear = {
      ...first,
      id: 'same-year',
      completed_date: '2025-10-24',
      is_public: false,
    };
    const nextYear = {
      ...sameYear,
      id: 'next-year',
      completed_date: '2026-10-20',
    };
    const unrelated = {
      ...nextYear,
      id: 'unrelated',
      isbn: 'unrelated-isbn',
      completed_date: null,
      completed_year: null,
    };
    const result = getLibraryRecordStats(
      [first],
      [sameYear, nextYear, unrelated],
      first.user_id,
      2026
    );
    const shelf = [first, ...result.maskedBooks];
    const overlap = result.visitorRecordStats?.shelfOverlap;
    const allTime = excludeMaskedShelfDuplicates(shelf, overlap?.all);
    const yearly = excludeMaskedShelfDuplicates(shelf, overlap?.yearly);

    expect(allTime.map((book) => book.id)).toEqual(['first', 'private-2']);
    expect(calculateBookStats(allTime, null, 2026).totalCompletedBooks).toBe(2);
    expect(calculateBookStats(yearly, 2025, 2026).totalCompletedBooks).toBe(1);
    expect(calculateBookStats(yearly, 2026, 2026).totalCompletedBooks).toBe(1);
    expect(result.overallStats.journey.totalPages).toBe(400);
    expect(result.maskedBooks).toHaveLength(3);
    expect(result.visitorRecordStats?.calendarPagesByMonth).toEqual({
      '2025-10': 400,
      '2026-10': 200,
    });
    expect(JSON.stringify(result)).not.toMatch(
      /reread-isbn|same-year|next-year/
    );
  });
});

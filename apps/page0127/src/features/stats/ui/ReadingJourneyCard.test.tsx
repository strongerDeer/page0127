import { renderToStaticMarkup } from 'react-dom/server';

import { describe, expect, it } from 'vitest';

import {
  calculateOverallStats,
  calculateReadingVolume,
} from '@/entities/book/api/getOverallStats';
import { createTestBook } from '@/entities/book/model/createTestBook';
import { maskPrivateBooks } from '@/entities/book/model/maskPrivateBook';

import { ReadingJourneyCard } from './ReadingJourneyCard';

describe('ReadingJourneyCard', () => {
  it('shows masked completions without displaying a fake first completion date', () => {
    const { journey } = calculateOverallStats([]);
    const markup = renderToStaticMarkup(
      <ReadingJourneyCard data={journey} completedTotal={4} />
    );

    expect(markup).toMatch(/>4<span[^>]*>권/);
    expect(markup).toContain('비공개 완독 포함');
    expect(markup).not.toContain('첫 완독부터');
    expect(markup).not.toContain('기록 시작 전');
  });

  it('shows aggregate page and time totals while masking individual books', () => {
    const privateBooks = Array.from({ length: 4 }, (_, index) =>
      createTestBook({
        id: String(index),
        isbn: `test-${index}`,
        page_count: [120, 240, 360, 480][index],
        is_public: false,
      })
    );
    const maskedBooks = maskPrivateBooks(privateBooks, privateBooks[0].user_id);
    const { journey } = calculateOverallStats([]);
    const volume = calculateReadingVolume(privateBooks);
    const markup = renderToStaticMarkup(
      <ReadingJourneyCard
        data={{ ...journey, ...volume }}
        completedTotal={maskedBooks.length}
      />
    );

    expect(maskedBooks.map((book) => book.page_count)).toEqual([
      null,
      null,
      null,
      null,
    ]);
    expect(markup).toMatch(/>4<span[^>]*>권/);
    expect(markup).toMatch(/>1,200<span[^>]*>쪽/);
    expect(markup).toMatch(/>20<span[^>]*>시간/);
  });

  it('counts public and private rereads of the same book once', () => {
    const publicReading = createTestBook({
      id: 'first',
      isbn: 'same',
      completed_date: '2026-01-01',
      page_count: 300,
    });
    const privateReread = {
      ...publicReading,
      id: 'second',
      completed_date: '2026-06-01',
      page_count: 360,
      is_public: false,
    };

    expect(
      calculateReadingVolume([publicReading, privateReread])
    ).toMatchObject({
      totalPages: 360,
      estimatedHours: 6,
    });
  });

  it('keeps the detailed metrics based on the supplied readings', () => {
    const book = createTestBook({ page_count: 240, is_public: false });
    const { journey } = calculateOverallStats([book]);
    const markup = renderToStaticMarkup(<ReadingJourneyCard data={journey} />);

    expect(markup).toMatch(/>1<span[^>]*>권/);
    expect(markup).toMatch(/>240<span[^>]*>쪽/);
  });
});

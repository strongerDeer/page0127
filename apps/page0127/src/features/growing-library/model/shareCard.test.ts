import { describe, expect, it } from 'vitest';

import { type Book, PRIVATE_BOOK_TITLE } from '@/entities/book';

import { pickYearBook, seoulYear, toShareCardInfo } from './shareCard';

const book = (
  id: string,
  completed_date: string | null,
  extra: {
    rating?: Book['rating'];
    is_life_book?: boolean;
    title?: string;
    completedYear?: number;
  } = {}
) => ({
  id,
  title: extra.title ?? `책 ${id}`,
  completed_date,
  completed_year: extra.completedYear ?? null,
  rating: extra.rating ?? null,
  is_life_book: extra.is_life_book ?? false,
  cover_image: `https://example.com/${id}.jpg`,
  provider_item_id: null,
  spine_image: null,
});

describe('올해의 책', () => {
  it('인생책이 별점보다 먼저다', () => {
    const picked = pickYearBook(
      [
        book('a', '2026-03-01', { rating: 5 }),
        book('b', '2026-01-01', { rating: 3, is_life_book: true }),
      ],
      2026
    );
    expect(picked?.id).toBe('b');
  });

  it('별점이 같으면 가장 최근에 다 읽은 책', () => {
    const picked = pickYearBook(
      [
        book('a', '2026-03-01', { rating: 4 }),
        book('b', '2026-09-01', { rating: 4 }),
      ],
      2026
    );
    expect(picked?.id).toBe('b');
  });

  it('올해 책만, 가린 비공개 책은 빼고 고른다', () => {
    expect(
      pickYearBook(
        [
          book('old', '2025-12-31', { rating: 5 }),
          book('hidden', '2026-05-01', { title: PRIVATE_BOOK_TITLE }),
        ],
        2026
      )
    ).toBeNull();
  });

  it('카드 숫자 — 올해 권수와 전체 권수', () => {
    const info = toShareCardInfo(
      'HJ',
      [book('a', '2026-01-01'), book('b', '2025-01-01'), book('c', null)],
      2026
    );
    expect(info.yearCount).toBe(1);
    expect(info.totalCount).toBe(3);
    expect(info.yearBook?.title).toBe('책 a');
  });

  it('서울 기준 해 — UTC 12월 31일 밤은 서울에선 다음 해', () => {
    expect(seoulYear(new Date('2026-12-31T14:59:59Z'))).toBe(2026);
    expect(seoulYear(new Date('2026-12-31T15:00:00Z'))).toBe(2027);
  });

  it('연도만 기록한 완독도 해당 해의 권수와 올해의 책에 반영한다', () => {
    const books = [
      book('2026-date', '2026-12-31', { rating: 4 }),
      book('2026-year', null, { completedYear: 2026, rating: 5 }),
      book('2027-year', null, { completedYear: 2027, rating: 4 }),
      book('unknown', null, { rating: 5 }),
    ];

    expect(toShareCardInfo('HJ', books, 2026)).toMatchObject({
      yearCount: 2,
      totalCount: 4,
      yearBook: { title: '책 2026-year' },
    });
    expect(toShareCardInfo('HJ', books, 2027)).toMatchObject({
      yearCount: 1,
      totalCount: 4,
      yearBook: { title: '책 2027-year' },
    });
  });
});

import { describe, expect, it } from 'vitest';

import { pickPublicReviews } from './publicReviews';

import type { PublicReviewRow } from './publicReviews';

const row = (over: Partial<PublicReviewRow>): PublicReviewRow => ({
  user_id: 'a',
  one_line_review: null,
  rating: null,
  status: 'completed',
  completed_date: null,
  ...over,
});

describe('pickPublicReviews', () => {
  it('회독하며 여러 번 남긴 한 줄평은 최근 것 하나만, 회독 수는 센다', () => {
    const reviews = pickPublicReviews([
      row({
        one_line_review: '두 번째 읽으니 보였다',
        rating: 4,
        completed_date: '2026-03-01',
      }),
      row({
        one_line_review: '처음 읽은 느낌',
        rating: 3,
        completed_date: '2024-05-01',
      }),
    ]);
    expect(reviews).toEqual([
      {
        review: '두 번째 읽으니 보였다',
        rating: 4,
        completedYear: 2026,
        readCount: 2,
      },
    ]);
  });

  it('최근 회독에 한 줄평이 없으면 앞선 회독의 한 줄평을 쓴다', () => {
    const reviews = pickPublicReviews([
      row({ one_line_review: '   ', rating: 5 }),
      row({
        one_line_review: '좋았다',
        rating: 0,
        completed_date: '2025-01-02',
      }),
    ]);
    expect(reviews).toEqual([
      { review: '좋았다', rating: null, completedYear: 2025, readCount: 2 },
    ]);
  });

  it('읽는 중인 리더는 완독 해 없이, 사람마다 한 칸', () => {
    const reviews = pickPublicReviews([
      row({
        user_id: 'a',
        one_line_review: 'A',
        status: 'reading',
        completed_date: '2026-01-01',
      }),
      row({ user_id: 'b', one_line_review: 'B', rating: 2 }),
    ]);
    expect(reviews).toEqual([
      { review: 'A', rating: null, completedYear: null, readCount: 0 },
      { review: 'B', rating: 2, completedYear: null, readCount: 1 },
    ]);
  });
});

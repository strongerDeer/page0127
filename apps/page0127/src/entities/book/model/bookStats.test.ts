import { describe, expect, it } from 'vitest';

import { summarizeBookStats } from './bookStats';

describe('summarizeBookStats', () => {
  it('회독한 사람은 완독 1명으로 센다 (모순: 리더 1명 · 2명이 완독 어긋남)', () => {
    const stats = summarizeBookStats([
      { user_id: 'hj', rating: 4 },
      { user_id: 'hj', rating: 4 },
    ]);
    expect(stats.completedCount).toBe(1);
    expect(stats.ratingCount).toBe(1);
    expect(stats.avgRating).toBe(4);
  });

  it('별점은 사람당 가장 최근 기록 하나만 평균에 넣는다', () => {
    // 최근 기록이 먼저 들어온다(updated_at 내림차순)
    const stats = summarizeBookStats([
      { user_id: 'a', rating: 5 },
      { user_id: 'b', rating: 3 },
      { user_id: 'a', rating: 1 },
    ]);
    expect(stats).toEqual({
      completedCount: 2,
      avgRating: 4,
      ratingCount: 2,
      ratingDistribution: [0, 0, 1, 0, 1],
    });
  });

  it('최근 회독에 별점이 없으면(null·0) 앞선 회독의 별점을 쓴다', () => {
    const stats = summarizeBookStats([
      { user_id: 'a', rating: 0 },
      { user_id: 'a', rating: null },
      { user_id: 'a', rating: 3 },
    ]);
    expect(stats).toEqual({
      completedCount: 1,
      avgRating: 3,
      ratingCount: 1,
      ratingDistribution: [0, 0, 1, 0, 0],
    });
  });

  it('별점이 하나도 없으면 완독 수만 센다', () => {
    const stats = summarizeBookStats([
      { user_id: 'a', rating: null },
      { user_id: 'b', rating: 0 },
    ]);
    expect(stats).toEqual({
      completedCount: 2,
      avgRating: 0,
      ratingCount: 0,
      ratingDistribution: [0, 0, 0, 0, 0],
    });
  });

  it('빈 목록', () => {
    expect(summarizeBookStats([])).toEqual({
      completedCount: 0,
      avgRating: 0,
      ratingCount: 0,
      ratingDistribution: [0, 0, 0, 0, 0],
    });
  });
});

import { describe, expect, it } from 'vitest';

import { seasonOfMonth, seoulMonth } from './season';

describe('계절 따라가기', () => {
  it('달로 계절을 정한다', () => {
    expect([1, 3, 6, 9, 12].map(seasonOfMonth)).toEqual([
      'winter',
      'spring',
      'summer',
      'autumn',
      'winter',
    ]);
  });

  it('서울 날짜 기준 — UTC 11월 30일 밤은 서울 12월', () => {
    expect(seoulMonth(new Date('2026-11-30T16:00:00Z'))).toBe(12);
  });
});

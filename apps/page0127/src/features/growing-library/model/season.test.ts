import { describe, expect, it } from 'vitest';

import {
  isRainySeason,
  newYearOf,
  seasonOfMonth,
  seoulMonth,
  weatherKind,
} from './season';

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

  it('새해 글씨는 서울 12월 31일~1월 7일, 맞이하는 해로', () => {
    expect(newYearOf(new Date('2026-12-30T15:00:00Z'))).toBe(2027); // 서울 12/31 0시
    expect(newYearOf(new Date('2027-01-07T14:59:00Z'))).toBe(2027); // 서울 1/7 23:59
    expect(newYearOf(new Date('2027-01-07T15:00:00Z'))).toBeNull(); // 서울 1/8
    expect(newYearOf(new Date('2026-12-30T14:59:00Z'))).toBeNull(); // 서울 12/30
  });

  it('여름은 장마철(6/20~7/31)만 비, 나머지는 맑음(반딧불)', () => {
    expect(isRainySeason(6, 19)).toBe(false);
    expect(isRainySeason(6, 20)).toBe(true);
    expect(isRainySeason(7, 31)).toBe(true);
    expect(isRainySeason(8, 1)).toBe(false);
    expect(weatherKind('summer', false)).toBe('firefly');
    expect(weatherKind('summer', true)).toBe('rain');
    expect(weatherKind('winter', false)).toBe('snow');
  });
});

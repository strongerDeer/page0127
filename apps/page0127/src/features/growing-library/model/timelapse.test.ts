import { describe, expect, it } from 'vitest';

import { isOnShelfBy } from './timelapse';

describe('1년 돌려보기', () => {
  it('지난해 책과 날짜 모르는 책은 처음부터 꽂혀 있다', () => {
    expect(isOnShelfBy('2025-11-02', 2026, 0)).toBe(true);
    expect(isOnShelfBy(null, 2026, 0)).toBe(true);
  });

  it('올해 책은 그달이 되어야 꽂힌다', () => {
    expect(isOnShelfBy('2026-03-15', 2026, 2)).toBe(false);
    expect(isOnShelfBy('2026-03-15', 2026, 3)).toBe(true);
  });

  it('해만 아는 올해 책은 12월에, 내년 책은 꽂히지 않는다', () => {
    expect(isOnShelfBy('2026', 2026, 11)).toBe(false);
    expect(isOnShelfBy('2026', 2026, 12)).toBe(true);
    expect(isOnShelfBy('2027-01-01', 2026, 12)).toBe(false);
  });
});

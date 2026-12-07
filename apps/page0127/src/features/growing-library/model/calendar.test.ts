import { describe, expect, it } from 'vitest';

import { doneDaysIn, monthShape } from './calendar';

describe('벽걸이 달력', () => {
  it('2026년 12월은 화요일에 시작하고 31일까지', () => {
    expect(monthShape(2026, 12)).toEqual({ firstWeekday: 2, days: 31 });
    expect(monthShape(2027, 2)).toEqual({ firstWeekday: 1, days: 28 });
  });

  it('그달에 다 읽은 날만, 중복 없이', () => {
    expect(
      doneDaysIn(
        ['2026-12-03', '2026-12-03', '2026-12-17', '2026-11-30', '2026', null],
        2026,
        12
      )
    ).toEqual([3, 17]);
  });
});

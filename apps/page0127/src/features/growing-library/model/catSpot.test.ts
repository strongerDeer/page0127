import { describe, expect, it } from 'vitest';

import { CAT_ROAMS, CAT_SPOTS, catPlacement } from './catSpot';

describe('시간대별 고양이 자리', () => {
  it('네 시간대 모두 자리와 자세가 다르다', () => {
    const spots = Object.values(CAT_SPOTS);
    expect(new Set(spots.map((s) => `${s.cx},${s.bottom}`)).size).toBe(4);
    expect(new Set(spots.map((s) => s.pose)).size).toBe(4);
  });

  it('자세가 달라도 발은 정한 바닥에 닿는다', () => {
    for (const spot of Object.values(CAT_SPOTS)) {
      const placed = catPlacement(spot);
      expect(placed.y + placed.h).toBeCloseTo(spot.bottom);
      expect(placed.x + placed.w / 2).toBeCloseTo(spot.cx);
    }
  });

  it('산책 자리는 그 시간대 대표 자리에서 시작하고 모두 다르다', () => {
    for (const [time, spots] of Object.entries(CAT_ROAMS)) {
      expect(spots[0]).toBe(CAT_SPOTS[time as keyof typeof CAT_SPOTS]);
      expect(new Set(spots.map((s) => `${s.cx},${s.bottom}`)).size).toBe(
        spots.length
      );
    }
  });
});

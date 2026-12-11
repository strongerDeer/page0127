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

  it('고양이 자리는 그 시간대 대표 자리에서 시작하고 모두 다르다', () => {
    for (const [time, spots] of Object.entries(CAT_ROAMS)) {
      expect(spots[0]).toBe(CAT_SPOTS[time as keyof typeof CAT_SPOTS]);
      expect(new Set(spots.map((s) => `${s.cx},${s.bottom}`)).size).toBe(
        spots.length
      );
    }
  });

  it('시간대에 따라 14곳에서 다섯 가지 자세를 보여 준다', () => {
    const spots = Object.values(CAT_ROAMS).flat();
    expect(new Set(spots.map(({ cx, bottom }) => `${cx},${bottom}`)).size).toBe(
      14
    );
    expect(new Set(spots.map(({ pose }) => pose))).toEqual(
      new Set(['sleep', 'stretch', 'groom', 'sit', 'gaze'])
    );
  });

  it('말고 자는 페르시안과 삼색이는 기지개를 켤 때보다 몸의 폭이 좁다', () => {
    for (const breed of ['persian', 'calico'] as const) {
      const asleep = catPlacement({ ...CAT_SPOTS.day, depth: 1 }, breed);
      const stretching = catPlacement({ ...CAT_SPOTS.dawn, depth: 1 }, breed);
      expect(asleep.w).toBeLessThan(stretching.w * 0.85);
    }
  });
});

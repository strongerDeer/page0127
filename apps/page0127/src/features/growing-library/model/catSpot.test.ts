import { describe, expect, it } from 'vitest';

import { CAT_SPOTS } from './catSpot';

describe('시간대별 고양이 자리', () => {
  it('네 시간대 모두 자리가 다르다', () => {
    const spots = Object.values(CAT_SPOTS).map((spot) => `${spot.x},${spot.y}`);
    expect(new Set(spots).size).toBe(4);
  });

  it('앞(아래)에 있을수록 크다 — 바닥 원근', () => {
    const sorted = Object.values(CAT_SPOTS).sort((a, b) => a.y - b.y);
    expect(sorted[0].scale).toBeLessThan(sorted[sorted.length - 1].scale);
  });
});

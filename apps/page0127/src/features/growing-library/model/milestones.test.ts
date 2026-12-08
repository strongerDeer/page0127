import { describe, expect, it } from 'vitest';

import {
  isUnlocked,
  lockedProps,
  nextMilestone,
  PROP_MILESTONES,
  unlockCount,
  unlockedBetween,
} from './milestones';

describe('기록 따라 열리는 소품', () => {
  it('뼈대 소품(책상 등)은 처음부터 열려 있다', () => {
    expect(unlockCount('desk')).toBe(0);
    expect(isUnlocked('desk', 0)).toBe(true);
  });

  it('권수가 닿는 순간 열린다', () => {
    expect(isUnlocked('mug', 4)).toBe(false);
    expect(isUnlocked('mug', 5)).toBe(true);
  });

  it('안 열린 소품만 끈다', () => {
    expect(lockedProps(10)).toEqual({
      'print-olive': false,
      'cat-house': false,
      cat: false,
      vase: false,
    });
    expect(lockedProps(1000)).toEqual({});
  });

  it('다음 소품과 남은 권수를 알려 준다', () => {
    expect(nextMilestone(0)).toEqual({ id: 'rug', count: 1, left: 1 });
    expect(nextMilestone(34)).toEqual({ id: 'cat', count: 50, left: 16 });
    expect(nextMilestone(100)).toBeNull();
  });

  it('권수는 앞에서부터 커진다', () => {
    const counts = PROP_MILESTONES.map((milestone) => milestone.count);
    expect([...counts].sort((a, b) => a - b)).toEqual(counts);
  });

  it('그사이 새로 열린 소품만 고른다', () => {
    expect(unlockedBetween(1, 34)).toEqual([
      'desk-lamp',
      'mug',
      'plant',
      'print-olive',
      'cat-house',
    ]);
    expect(unlockedBetween(34, 34)).toEqual([]);
  });
});

import { describe, expect, it } from 'vitest';

import {
  getCurrentLibraryYear,
  getSeoulToday,
} from '@/entities/book/model/libraryPeriod';

import {
  isJanuaryReadingGoalVisit,
  januaryReadingGoalKey,
  markJanuaryReadingGoalSeen,
  needsJanuaryReadingGoal,
} from './januaryReadingGoal';

describe('1월 독서 목표 안내', () => {
  it.each([
    ['2026-12-31T14:59:59Z', false],
    ['2026-12-31T15:00:00Z', true],
    ['2027-01-31T14:59:59Z', true],
    ['2027-01-31T15:00:00Z', false],
    ['2027-12-31T15:00:00Z', true],
  ])('한국 시간으로 %s의 안내 기간을 판정한다', (timestamp, expected) => {
    const date = new Date(timestamp);
    expect(
      isJanuaryReadingGoalVisit(
        getSeoulToday(date),
        getCurrentLibraryYear(date)
      )
    ).toBe(expected);
  });

  it('올해 목표가 없을 때만 안내하고 모르는 상태는 제외한다', () => {
    const previous = { year: 2026, target: 12 };
    const current = { year: 2027, target: 24 };

    expect(needsJanuaryReadingGoal(2027, null, [])).toBe(true);
    expect(needsJanuaryReadingGoal(2027, previous, [previous])).toBe(true);
    expect(needsJanuaryReadingGoal(2027, current, [])).toBe(false);
    expect(needsJanuaryReadingGoal(2027, previous, [current])).toBe(false);
    expect(needsJanuaryReadingGoal(2027, null, null)).toBe(false);
  });

  it('같은 브라우저에서 계정·연도별로 한 번만 안내한다', () => {
    const items = new Map<string, string>();
    const browser = {
      localStorage: {
        getItem: (key: string) => items.get(key) ?? null,
        setItem: (key: string, value: string) => items.set(key, value),
      },
    };
    const claim = (user: string, year: number) =>
      markJanuaryReadingGoalSeen(browser, januaryReadingGoalKey(user, year));
    expect(claim('first-user', 2027)).toBe(true);
    expect(claim('first-user', 2027)).toBe(false);
    expect(claim('other-user', 2027)).toBe(true);
    expect(claim('first-user', 2028)).toBe(true);
    expect(claim('first-user', 2027)).toBe(false);
  });

  it('저장소를 사용할 수 없으면 반복 노출을 피한다', () => {
    const blocked = {
      get localStorage(): Storage {
        throw new Error('storage unavailable');
      },
    };
    const outOfSpace = {
      localStorage: {
        getItem: () => null,
        setItem: () => {
          throw new Error('storage quota');
        },
      },
    };
    expect(markJanuaryReadingGoalSeen(blocked, 'test')).toBe(false);
    expect(markJanuaryReadingGoalSeen(outOfSpace, 'test')).toBe(false);
  });
});

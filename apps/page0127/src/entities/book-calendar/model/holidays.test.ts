import { describe, expect, it } from 'vitest';

import { holidayName, HOLIDAYS, isRedDay } from './holidays';

describe('holidayName — 달력 칸 공휴일 이름', () => {
  it('2026 성탄절(평일 금요일)을 찾는다', () => {
    expect(holidayName('2026-12-25')).toBe('성탄절');
  });

  it('연휴·대체공휴일도 공휴일로 본다', () => {
    expect(holidayName('2027-02-07')).toBe('설날');
    expect(holidayName('2027-02-08')).toBe('설날 연휴');
    expect(holidayName('2027-02-09')).toBe('대체공휴일');
    expect(holidayName('2028-10-05')).toBe('대체공휴일');
  });

  it('임시공휴일(선거일)도 들어 있다', () => {
    expect(holidayName('2028-04-12')).toBe('국회의원 선거일');
  });

  it('평범한 평일은 null', () => {
    expect(holidayName('2026-12-24')).toBeNull();
    expect(holidayName('2027-03-02')).toBeNull();
  });

  it('표에 없는 해는 에러 없이 null', () => {
    expect(holidayName('2030-12-25')).toBeNull();
  });
});

describe('isRedDay — 숫자를 빨갛게 칠할 날', () => {
  it('일요일이면 공휴일이 아니어도 빨강', () => {
    // 2026-12-27 은 일요일
    expect(isRedDay('2026-12-27')).toBe(true);
  });

  it('평일 공휴일은 빨강', () => {
    expect(isRedDay('2026-12-25')).toBe(true);
  });

  it('토요일·평일은 빨강 아님', () => {
    expect(isRedDay('2026-12-26')).toBe(false);
    expect(isRedDay('2026-12-24')).toBe(false);
  });
});

describe('HOLIDAYS 날짜표 형식', () => {
  it('모든 키가 실제 있는 YYYY-MM-DD 날짜', () => {
    for (const key of Object.keys(HOLIDAYS)) {
      expect(key).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(new Date(`${key}T00:00:00Z`).toISOString().slice(0, 10)).toBe(key);
    }
  });
});

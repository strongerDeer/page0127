import { describe, expect, it } from 'vitest';

import {
  getPersonalityColor,
  getPersonalityFamilyName,
  PERSONALITY_FAMILIES,
  READING_PERSONALITY_TYPES,
  selectablePersonalityTypes,
} from './personalityTypes';

/** 모든 근거가 충분한 사람 */
const richStats = {
  ratedBooksCount: 40,
  maxSameAuthorCount: 5,
  memoBooksCount: 10,
};

describe('성향 카탈로그 — 8계열 × 2 = 16', () => {
  it('타입은 16개, 계열은 8개다', () => {
    expect(READING_PERSONALITY_TYPES).toHaveLength(16);
    expect(PERSONALITY_FAMILIES).toHaveLength(8);
  });

  it('모든 타입의 계열이 계열 카탈로그에 있고, 색은 계열 색과 같다', () => {
    for (const type of READING_PERSONALITY_TYPES) {
      const family = PERSONALITY_FAMILIES.find((f) => f.name === type.family);
      expect(family, `${type.name} 의 계열 ${type.family}`).toBeDefined();
      expect(type.color).toBe(family?.color);
    }
  });

  it('계열마다 타입이 2개씩이다', () => {
    for (const family of PERSONALITY_FAMILIES) {
      const members = READING_PERSONALITY_TYPES.filter(
        (t) => t.family === family.name
      );
      expect(members, family.name).toHaveLength(2);
    }
  });

  it('이름이 겹치지 않는다 — 타입끼리도, 계열과도', () => {
    const names = [
      ...READING_PERSONALITY_TYPES.map((t) => t.name),
      ...PERSONALITY_FAMILIES.map((f) => f.name),
    ];
    expect(new Set(names).size).toBe(names.length);
  });
});

describe('selectablePersonalityTypes — 근거 없는 타입은 선택지에서 뺀다', () => {
  it('근거가 다 있으면 16개 전부 고를 수 있다', () => {
    expect(selectablePersonalityTypes(richStats)).toHaveLength(16);
  });

  it('완독이 적으면 다독 계열(2종)이 빠진다', () => {
    const names = selectablePersonalityTypes({
      ...richStats,
      ratedBooksCount: 6,
    }).map((t) => t.name);
    expect(names).not.toContain('장르를 가리지 않는 사람');
    expect(names).not.toContain('읽기가 습관이 된 사람');
    expect(names).toHaveLength(14);
  });

  it('같은 저자 책이 3권 미만이면 "한 작가를 따라 읽는 사람"이 빠진다', () => {
    const names = selectablePersonalityTypes({
      ...richStats,
      maxSameAuthorCount: 2,
    }).map((t) => t.name);
    expect(names).not.toContain('한 작가를 따라 읽는 사람');
    expect(names).toContain('한 분야를 끝까지 파는 사람');
  });

  it('메모 책이 2권 미만이면 "밑줄을 모으는 사람"이 빠진다', () => {
    const names = selectablePersonalityTypes({
      ...richStats,
      memoBooksCount: 0,
    }).map((t) => t.name);
    expect(names).not.toContain('밑줄을 모으는 사람');
    expect(names).toContain('문체를 음미하는 사람');
  });

  it('근거가 전부 모자라도 조건 없는 타입들은 남는다 — 선택지가 비지 않는다', () => {
    const names = selectablePersonalityTypes({
      ratedBooksCount: 5,
      maxSameAuthorCount: 1,
      memoBooksCount: 0,
    });
    expect(names.length).toBeGreaterThanOrEqual(12);
  });
});

describe('이름 → 색·계열 — 세분화 이전 분석(계열 이름)과도 이어진다', () => {
  it('세부 타입 이름은 계열 색을 받는다', () => {
    expect(getPersonalityColor('마음의 지도를 그리는 사람')).toBe('#7a5cf0');
  });

  it('계열 이름(예전 8타입·첫인상)도 같은 색을 받는다', () => {
    expect(getPersonalityColor('마음의 결을 읽는 사람')).toBe('#7a5cf0');
  });

  it('카탈로그 밖 이름(AI 드리프트)은 기본색이다', () => {
    expect(getPersonalityColor('감성 충만 독서가')).toBe('#66779a');
  });

  it('계열 이름 찾기 — 타입은 계열로, 계열은 그대로, 밖 이름은 null', () => {
    expect(getPersonalityFamilyName('마음의 지도를 그리는 사람')).toBe(
      '마음의 결을 읽는 사람'
    );
    expect(getPersonalityFamilyName('마음의 결을 읽는 사람')).toBe(
      '마음의 결을 읽는 사람'
    );
    expect(getPersonalityFamilyName('감성 충만 독서가')).toBeNull();
  });
});

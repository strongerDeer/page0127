import { describe, expect, it } from 'vitest';

import { getCompatibilityMatchType, MATCH_KINDS } from './compatibilityTypes';

describe('getCompatibilityMatchType', () => {
  it('점수 4구간 × 결 4종 = 16타입이 모두 이름·그림을 가진다', () => {
    const names = new Set<string>();
    for (const score of [80, 66, 50, 20]) {
      for (const kind of MATCH_KINDS) {
        const type = getCompatibilityMatchType(score, kind);
        expect(type?.name).toBeTruthy();
        expect(type?.imageSrc).toMatch(/^\/images\/chemistry\/match-.+\.webp$/);
        names.add(type!.name);
      }
    }
    expect(names.size).toBe(16);
  });

  it('구간 경계는 이상(≥)이다', () => {
    expect(getCompatibilityMatchType(75, 'mood')?.imageSrc).toContain('75plus');
    expect(getCompatibilityMatchType(74, 'mood')?.imageSrc).toContain('60-74');
    expect(getCompatibilityMatchType(40, 'pace')?.imageSrc).toContain('40-59');
    expect(getCompatibilityMatchType(39, 'pace')?.imageSrc).toContain('0-39');
  });

  it('결이 없거나 모르는 값이면 null(옛 결과는 5구간 이름으로)', () => {
    expect(getCompatibilityMatchType(66, undefined)).toBeNull();
    expect(getCompatibilityMatchType(66, 'unknown')).toBeNull();
  });
});

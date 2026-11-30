import { describe, expect, it } from 'vitest';

import { hasFinalConsonant, objectParticle } from './hangul';

describe('hasFinalConsonant', () => {
  it.each([
    ['대온실 수리 보고서', false],
    ['어린 왕자', false],
    ['채식주의자', false],
    ['소년이 온다', false],
    ['파친코', false],
    ['데미안', true],
    ['작별하지 않는다', false],
    ['나의 라임 오렌지나무', false],
    ['불편한 편의점', true],
    ['어린 왕자 (개정판)', true],
  ])('%s → %s', (word, expected) => {
    expect(hasFinalConsonant(word)).toBe(expected);
  });

  it('한글로 끝나지 않으면 판단하지 않는다', () => {
    expect(hasFinalConsonant('1984')).toBeNull();
    expect(hasFinalConsonant('Clean Code')).toBeNull();
    expect(hasFinalConsonant('')).toBeNull();
  });
});

describe('objectParticle', () => {
  it('받침 있으면 을, 없으면 를', () => {
    expect(objectParticle('데미안')).toBe('을');
    expect(objectParticle('대온실 수리 보고서')).toBe('를');
  });

  it('모르면 null', () => {
    expect(objectParticle('1984')).toBeNull();
  });
});

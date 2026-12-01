import { describe, expect, it } from 'vitest';

import { pickBeltStart, pickHomeBelts } from './pickHomeBanner';

import type { HeroSlide } from '../types';

const slide = (over: Partial<HeroSlide>): HeroSlide => ({
  id: 'x',
  eyebrow: '',
  lines: ['', ''],
  sub: '',
  href: '/',
  cta: '',
  bg: '#fff',
  fg: '#000',
  beltStyle: 'custom',
  beltArt: null,
  ...over,
});

describe('pickHomeBelts — 직접 띠지만 롤링', () => {
  it('기본 띠지를 고른 옛 줄은 빼고, 순서는 그대로', () => {
    const belts = pickHomeBelts([
      slide({ id: 'prince' }),
      slide({ id: 'old', beltStyle: 'default' }),
      slide({ id: 'carol' }),
    ]);
    expect(belts.map((b) => b.id)).toEqual(['prince', 'carol']);
  });
});

describe('pickBeltStart — 첫 띠지는 방문마다 무작위', () => {
  it('0~1 난수를 장 번호로 바꾼다', () => {
    expect(pickBeltStart(2, () => 0)).toBe(0);
    expect(pickBeltStart(2, () => 0.99)).toBe(1);
    expect(pickBeltStart(3, () => 0.5)).toBe(1);
  });

  it('1장 이하면 늘 0', () => {
    expect(pickBeltStart(1, () => 0.9)).toBe(0);
    expect(pickBeltStart(0, () => 0.9)).toBe(0);
  });
});

import { describe, expect, it } from 'vitest';

import { pickBeltStart, pickHomeBanner } from './pickHomeBanner';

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
  cover: { style: 'default' },
  ...over,
});

const xmasCover = {
  style: 'custom',
  bg: '#7a1f2b',
  fg: '#fff8ec',
  title: null,
  showNumber: true,
  art: null,
} as const;

describe('pickHomeBanner — 띠지와 표지를 따로 고른다', () => {
  it('직접 띠지는 전부 롤링, 표지는 갈아입힌 것 중 첫째', () => {
    const prince = slide({ id: 'prince' });
    const xmas = slide({ id: 'xmas', beltStyle: 'default', cover: xmasCover });
    const carol = slide({ id: 'carol' });
    const { belts, cover } = pickHomeBanner([prince, xmas, carol]);
    expect(belts.map((b) => b.id)).toEqual(['prince', 'carol']);
    expect(cover).toEqual(xmasCover);
  });

  it('표지를 바꾼 배너가 없으면 표지는 null(기본 표지)', () => {
    expect(pickHomeBanner([slide({})]).cover).toBeNull();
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

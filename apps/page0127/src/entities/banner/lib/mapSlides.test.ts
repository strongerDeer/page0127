import { describe, expect, it } from 'vitest';

import {
  DEFAULT_COVER_BG,
  DEFAULT_COVER_FG,
  rowToHeroSlide,
  slidesOrFallback,
  themeToCover,
} from './mapSlides';

import type { CoverThemeRow, HeroSlide, HeroSlideRow } from '../types';

const row: HeroSlideRow = {
  id: 'uuid-1',
  eyebrow: 'eb',
  line1: 'a',
  line2: 'b',
  sub: 's',
  href: '/x',
  cta: 'go',
  bg: '#000',
  fg: '#fff',
  sort_order: 0,
  is_active: true,
  audience: 'all',
  starts_at: null,
  ends_at: null,
  click_count: 0,
  belt_style: 'custom',
  belt_art_url: null,
};

const theme: CoverThemeRow = {
  id: 't1',
  name: '크리스마스',
  bg: '#7a1f2b',
  fg: '#fff8ec',
  title: null,
  big_number: null,
  show_number: true,
  art_url: null,
  art_x: 50,
  art_y: 70,
  art_w: 40,
  is_active: true,
  starts_at: null,
  ends_at: null,
  created_at: '2026-12-01T00:00:00Z',
  updated_at: '2026-12-01T00:00:00Z',
};

describe('rowToHeroSlide', () => {
  it('DB 행을 HeroSlide로 매핑(lines는 [line1,line2])', () => {
    expect(rowToHeroSlide(row)).toEqual({
      id: 'uuid-1',
      eyebrow: 'eb',
      lines: ['a', 'b'],
      sub: 's',
      href: '/x',
      cta: 'go',
      bg: '#000',
      fg: '#fff',
      beltStyle: 'custom',
      beltArt: null,
    });
  });
});

describe('themeToCover', () => {
  it('행이 없으면 기본 표지', () => {
    expect(themeToCover(null)).toEqual({ style: 'default' });
  });

  it('색·제목·숫자·그림을 담고, 빈 제목·숫자는 null', () => {
    expect(
      themeToCover({
        ...theme,
        title: '  ',
        big_number: ' 1225 ',
        show_number: true,
        art_url: 'https://x/a.webp',
        art_x: 70,
        art_y: 40,
        art_w: 100,
      })
    ).toEqual({
      style: 'custom',
      bg: '#7a1f2b',
      fg: '#fff8ec',
      title: null,
      showNumber: true,
      number: '1225',
      art: { url: 'https://x/a.webp', x: 70, y: 40, w: 100 },
    });
  });

  it('색이 비면 기본 표지 색, 그림 없으면 art=null, 숫자 비면 null(0127)', () => {
    expect(themeToCover({ ...theme, bg: '', fg: '', big_number: '' })).toEqual({
      style: 'custom',
      bg: DEFAULT_COVER_BG,
      fg: DEFAULT_COVER_FG,
      title: null,
      showNumber: true,
      number: null,
      art: null,
    });
  });
});

describe('slidesOrFallback', () => {
  const fallback: HeroSlide[] = [
    {
      id: 'f',
      eyebrow: '',
      lines: ['f1', 'f2'],
      sub: '',
      href: '/',
      cta: 'c',
      bg: '#1',
      fg: '#2',
      beltStyle: 'custom',
      beltArt: null,
    },
  ];
  it('행이 있으면 매핑 결과', () => {
    expect(slidesOrFallback([row], fallback).map((s) => s.id)).toEqual([
      'uuid-1',
    ]);
  });
  it('행이 비면 폴백', () => {
    expect(slidesOrFallback([], fallback)).toBe(fallback);
  });
});

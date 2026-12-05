import { describe, expect, it } from 'vitest';

import { hasShelfChanged } from './shelfChange';

const analysis = {
  created_at: '2026-12-05T00:00:00Z',
  analyzed_books_count_1: 2,
  analyzed_books_count_2: 2,
};
const old = {
  created_at: '2026-11-01T00:00:00Z',
  updated_at: '2026-11-01T00:00:00Z',
};

describe('hasShelfChanged', () => {
  it('권수·시각이 그대로면 변화 없음', () => {
    expect(
      hasShelfChanged({ analysis, books1: [old, old], books2: [old, old] })
    ).toBe(false);
  });
  it('권수가 다르면 변화', () => {
    expect(
      hasShelfChanged({ analysis, books1: [old], books2: [old, old] })
    ).toBe(true);
  });
  it('분석 뒤에 만들어진 책이 있으면 변화(30권 상한 이후)', () => {
    const fresh = { created_at: '2026-12-06T00:00:00Z' };
    const full = Array.from({ length: 30 }, () => old);
    expect(
      hasShelfChanged({
        analysis: { ...analysis, analyzed_books_count_1: 30 },
        books1: [fresh, ...full],
        books2: [old, old],
      })
    ).toBe(true);
  });
  it('분석 뒤에 수정된 책이 있으면 변화', () => {
    const edited = { ...old, updated_at: '2026-12-06T00:00:00Z' };
    expect(
      hasShelfChanged({ analysis, books1: [edited, old], books2: [old, old] })
    ).toBe(true);
  });
  it('30권 넘게 있어도 권수는 30으로 비교한다', () => {
    const full = Array.from({ length: 40 }, () => old);
    expect(
      hasShelfChanged({
        analysis: { ...analysis, analyzed_books_count_1: 30 },
        books1: full,
        books2: [old, old],
      })
    ).toBe(false);
  });
});

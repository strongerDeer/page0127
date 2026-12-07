import { describe, expect, it } from 'vitest';

import { nextTaste, tasteOf, unlockedTastes } from './tasteProps';

describe('취향 소품', () => {
  it('분류 경로의 가장 좁은 칸부터 본다 — 소설/시/희곡>한국시 는 시', () => {
    expect(tasteOf('국내도서>소설/시/희곡>한국시')).toBe('flowers');
    expect(tasteOf('국내도서>소설/시/희곡>한국소설')).toBe('candle');
    expect(tasteOf('국내도서>에세이>여행에세이')).toBe('frame');
    expect(tasteOf('국내도서>여행>국내여행')).toBe('globe');
    expect(tasteOf('국내도서>과학>물리학')).toBe('flask');
    expect(tasteOf('국내도서>경제경영>재테크/투자')).toBe('trophy');
    expect(tasteOf('국내도서>인문학>철학')).toBe('hourglass');
    expect(tasteOf(null)).toBeNull();
    expect(tasteOf('국내도서>어린이')).toBeNull();
  });

  it('세 권부터 생기고, 많이 읽은 장르가 먼저 놓인다', () => {
    const books = [
      ...Array(3).fill({ category: '국내도서>여행>해외여행' }),
      ...Array(5).fill({ category: '국내도서>소설/시/희곡>한국소설' }),
      ...Array(2).fill({ category: '국내도서>과학>생물학' }),
    ];
    expect(unlockedTastes(books).map((taste) => taste.id)).toEqual([
      'candle',
      'globe',
    ]);
    expect(nextTaste(books)).toEqual({ id: 'flask', count: 2, left: 1 });
  });
});

import { describe, expect, it } from 'vitest';

import {
  formatBookCategory,
  pickPageCount,
  summarizeBookFacts,
} from './bookFacts';

import type { BookFactRow } from './bookFacts';

describe('formatBookCategory', () => {
  it('요청한 경우 화면용 첫 분류만 반환한다', () => {
    expect(formatBookCategory('국내도서>에세이>사진/그림 에세이', 1)).toBe(
      '에세이'
    );
    const yes24Category = 'eBook-자기관리-처세술/삶의자세';
    expect(formatBookCategory(yes24Category, 1)).toBe('자기관리');
    expect(formatBookCategory(yes24Category)).toBe('자기관리-처세술/삶의자세');
    expect(formatBookCategory('에세이-여행', 1)).toBe('에세이-여행');
  });

  it('YES24 한 단계 분류에서 판매 구분을 뗀다', () => {
    expect(formatBookCategory('국내도서-소설/시/희곡')).toBe('소설/시/희곡');
    expect(formatBookCategory('국내도서-IT 모바일')).toBe('IT 모바일');
  });

  it('알라딘 여러 단계는 두 단계까지만', () => {
    expect(
      formatBookCategory(
        '국내도서>소설/시/희곡>한국소설>2000년대 이후 한국소설'
      )
    ).toBe('소설/시/희곡 › 한국소설');
  });

  it('판매 구분이 아닌 "-"는 자르지 않는다', () => {
    expect(formatBookCategory('에세이-여행')).toBe('에세이-여행');
  });

  it('비었거나 판매 구분뿐이면 null', () => {
    expect(formatBookCategory(null)).toBeNull();
    expect(formatBookCategory('')).toBeNull();
    expect(formatBookCategory('국내도서')).toBeNull();
  });
});

describe('pickPageCount', () => {
  it('가장 많이 나온 쪽수를 고른다', () => {
    expect(pickPageCount([312, 312, 999])).toBe(312);
  });

  it('동률이면 먼저 나온 값', () => {
    expect(pickPageCount([280, 300])).toBe(280);
  });

  it('null·0·음수·소수는 버리고, 남는 게 없으면 null', () => {
    expect(pickPageCount([null, 0, -3, 12.5, undefined])).toBeNull();
    expect(pickPageCount([null, 240])).toBe(240);
  });
});

const row = (over: Partial<BookFactRow>): BookFactRow => ({
  user_id: 'u1',
  status: 'completed',
  page_count: null,
  is_life_book: false,
  start_date: null,
  completed_date: null,
  ...over,
});

describe('summarizeBookFacts', () => {
  it('인생책은 사람 단위로 센다', () => {
    const facts = summarizeBookFacts([
      row({ user_id: 'a', is_life_book: true }),
      row({ user_id: 'a', is_life_book: true }),
      row({ user_id: 'b', is_life_book: false }),
    ]);
    expect(facts.lifeBookCount).toBe(1);
  });

  it('기간은 사람마다 최근 완독 1건의 중앙값, 당일 완독은 1일', () => {
    const facts = summarizeBookFacts([
      row({
        user_id: 'a',
        start_date: '2026-11-01',
        completed_date: '2026-11-10',
      }),
      // a 의 예전 회독 — 무시
      row({
        user_id: 'a',
        start_date: '2025-01-01',
        completed_date: '2025-12-31',
      }),
      row({
        user_id: 'b',
        start_date: '2026-11-05',
        completed_date: '2026-11-05',
      }),
      row({
        user_id: 'c',
        start_date: '2026-10-01',
        completed_date: '2026-10-20',
      }),
    ]);
    // a=10, b=1, c=20 → 10
    expect(facts.typicalDays).toBe(10);
  });

  it('표본이 한 명이면 기간을 말하지 않는다', () => {
    const facts = summarizeBookFacts([
      row({ start_date: '2026-11-01', completed_date: '2026-11-10' }),
    ]);
    expect(facts.typicalDays).toBeNull();
  });

  it('읽는 중·날짜 뒤집힘은 기간에서 뺀다', () => {
    const facts = summarizeBookFacts([
      row({
        user_id: 'a',
        status: 'reading',
        start_date: '2026-11-01',
        completed_date: '2026-11-10',
      }),
      row({
        user_id: 'b',
        start_date: '2026-11-10',
        completed_date: '2026-11-01',
      }),
    ]);
    expect(facts.typicalDays).toBeNull();
  });
});

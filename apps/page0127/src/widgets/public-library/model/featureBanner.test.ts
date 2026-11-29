import { describe, expect, it } from 'vitest';

import {
  countNewBooksSinceAnalysis,
  isReanalyzeLocked,
  toTasteBannerDescription,
} from './featureBanner';

const base = {
  unlocked: true,
  booksToUnlock: 0,
  lastAnalyzedAt: null,
  remaining: 3,
  bookLabel: '평가한 완독 책',
};

describe('toTasteBannerDescription', () => {
  it('5권 전이면 남은 권수를 말한다', () => {
    expect(
      toTasteBannerDescription({ ...base, unlocked: false, booksToUnlock: 2 })
    ).toBe('평가한 완독 책이 2권 더 모이면 볼 수 있어요');
  });

  it('분석 이력이 있으면 날짜(한국 시간)와 남은 횟수', () => {
    // UTC 11/15 15:30 = KST 11/16 00:30
    expect(
      toTasteBannerDescription({
        ...base,
        lastAnalyzedAt: '2026-11-15T15:30:00Z',
      })
    ).toBe('11월 16일 분석 · 이번 달 3번 남음');
  });

  it('첫 분석 전이면 무엇을 하는지와 남은 횟수', () => {
    expect(toTasteBannerDescription(base)).toBe(
      '평가한 완독 책으로 독서 성향을 읽어 줘요 · 이번 달 3번 남음'
    );
  });
});

describe('isReanalyzeLocked', () => {
  const gate = { minNewBooks: 5 };

  it('분석 이력이 있고 새 책이 5권 미만이면 막힌다 — 버튼이 주 버튼이 아니다', () => {
    expect(
      isReanalyzeLocked({
        ...gate,
        hasHistory: true,
        newBooksSinceLastAnalysis: 0,
      })
    ).toBe(true);
    expect(
      isReanalyzeLocked({
        ...gate,
        hasHistory: true,
        newBooksSinceLastAnalysis: 4,
      })
    ).toBe(true);
  });

  it('새 책이 5권 이상이면 열린다', () => {
    expect(
      isReanalyzeLocked({
        ...gate,
        hasHistory: true,
        newBooksSinceLastAnalysis: 5,
      })
    ).toBe(false);
  });

  it('첫 분석 전(이력 없음)은 다시 분석 게이트와 상관없다', () => {
    expect(
      isReanalyzeLocked({
        ...gate,
        hasHistory: false,
        newBooksSinceLastAnalysis: null,
      })
    ).toBe(false);
  });
});

describe('countNewBooksSinceAnalysis', () => {
  it('분석이 저장한 기준점(shelf_rated_count)과의 차이가 새 책 수다', () => {
    expect(
      countNewBooksSinceAnalysis({
        currentRatedCount: 168,
        shelfRatedCountAtAnalysis: 165,
        analyzedBooksCount: 50,
      })
    ).toBe(3);
  });

  it('55권 넘는 서재도 방금 분석했으면 0 — analyzed_books_count(최대 50) 근사를 안 쓴다', () => {
    // 버그 재현(2026-11-29): 165권 서재가 기준점 없이 50과 비교되면 늘 115로 열려 있었다
    expect(
      countNewBooksSinceAnalysis({
        currentRatedCount: 165,
        shelfRatedCountAtAnalysis: 165,
        analyzedBooksCount: 50,
      })
    ).toBe(0);
  });

  it('기준점이 없는 옛 분석은 예전 근사(analyzed_books_count)로 돌아간다', () => {
    expect(
      countNewBooksSinceAnalysis({
        currentRatedCount: 12,
        shelfRatedCountAtAnalysis: undefined,
        analyzedBooksCount: 10,
      })
    ).toBe(2);
  });

  it('책을 지워 총량이 기준점보다 줄어도 음수가 아니라 0', () => {
    expect(
      countNewBooksSinceAnalysis({
        currentRatedCount: 160,
        shelfRatedCountAtAnalysis: 165,
        analyzedBooksCount: 50,
      })
    ).toBe(0);
  });

  it('둘 다 없으면 셀 수 없다 — null', () => {
    expect(
      countNewBooksSinceAnalysis({
        currentRatedCount: 10,
        shelfRatedCountAtAnalysis: null,
        analyzedBooksCount: null,
      })
    ).toBe(null);
  });
});

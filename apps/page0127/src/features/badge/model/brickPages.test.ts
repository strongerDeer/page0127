import { describe, expect, it } from 'vitest';

import { createTestBook } from '@/entities/book/model/createTestBook';

import { computeBadges } from './badges';

const brick = (page_count: number) =>
  computeBadges({
    books: [createTestBook({ page_count, completed_date: '2026-10-25' })],
    readingGoal: null,
    firstTasteAnalysisAt: null,
  }).find((badge) => badge.id === 'brick')!;

describe('벽돌책 완독 기준', () => {
  it('600쪽 이상부터 받는다 — 508쪽 민음사 페스트는 아니다', () => {
    expect(brick(508).earned).toBe(false);
    expect(brick(599).earned).toBe(false);
    expect(brick(600).earned).toBe(true);
  });
  it('설명도 기준을 따라간다', () => {
    expect(brick(600).description).toBe('600쪽 이상 책 완독');
  });
});

import { describe, expect, it } from 'vitest';

import { exportRoomBadges, recentRoomBadges } from './roomBadge';

import type { Book } from '@/entities/book';

const book = {
  id: 'one',
  title: '공개',
  status: 'completed',
  completed_date: '2026-05-01',
  created_at: '2026-04-01',
  is_public: true,
  is_life_book: true,
  read_count: 3,
} as Book;
const input = {
  books: [book],
  readingGoal: null,
  firstTasteAnalysisAt: null,
  activity: {
    firstBingoOn: '2026-12-01',
    bingoMilestones: [{ size: 3, at: '2026-12-01' }],
    firstTasteAnalysisAt: null,
    firstCompatibilityAt: null,
    visitCount: null,
    visitMilestones: [],
  },
};

describe('결산 파일 배지판', () => {
  it('공개 책으로 얻은 배지만 남기고 빙고와 누적 회독 수를 쓰지 않는다', () => {
    const hidden = ['bingo', 'reread', 'worn-out'];
    expect(recentRoomBadges(input).map((b) => b.id)).toEqual(expect.arrayContaining(hidden));
    const exported = exportRoomBadges(input);
    expect(exported.some((b) => b.id === 'life-book')).toBe(true);
    expect(exported.every((b) => !hidden.includes(b.id) && !b.book)).toBe(true);
  });

  it('비공개 인생책을 추가해도 저장할 배지는 바뀌지 않는다', () => {
    const books = [{ ...book, is_life_book: false }];
    const before = exportRoomBadges({ ...input, books });
    expect(exportRoomBadges({
      ...input,
      books: [...books, { ...book, id: 'hidden', is_public: false }],
    })).toEqual(before);
    expect(before.some((b) => b.id === 'life-book')).toBe(false);
  });
});

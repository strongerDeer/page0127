import { describe, expect, it } from 'vitest';

import { roomReadingData } from './roomReadingData';

import type { Book } from '@/entities/book';

const reading = (input: Partial<Omit<Book, 'is_public'>> & Pick<Book, 'id'> & { is_public?: boolean | null }): Book =>
  ({
    user_id: 'owner',
    isbn: null,
    title: '공개 책',
    status: 'completed',
    is_public: true,
    is_life_book: false,
    read_count: 1,
    completed_date: '2025-12-31',
    completed_year: null,
    created_at: '2025-12-31T00:00:00Z',
    page_count: 100,
    rating: 3,
    ...input,
  }) as Book;

const info = { ownerId: 'owner', ownerName: '독자', goals: [], year: 2026 };

describe('서재 통계 공개 범위', () => {
  it('책상 옆 읽고 싶어요는 등록순으로 방문자에게 명시적으로 공개한 책만 보여 준다', () => {
    const books = [
      reading({ id: 'new', status: 'want_to_read' }),
      reading({ id: 'private', status: 'want_to_read', is_public: false }),
      reading({ id: 'unset', status: 'want_to_read', is_public: null }),
      reading({ id: 'old', status: 'want_to_read', created_at: '2025-01-01' }),
      reading({ id: 'reading', status: 'reading' }),
      reading({ id: 'finished' }),
    ];
    const input = { ...info, books, privateRows: [] };
    const owner = roomReadingData({ ...input, audience: 'owner' });
    const visitor = roomReadingData({ ...input, audience: 'visitor' });
    expect(owner.wanted.map(({ id }) => id)).toEqual(['old', 'new', 'private', 'unset']);
    expect(visitor.wanted.map(({ id }) => id)).toEqual(['old', 'new']);
    for (const room of [owner, visitor]) {
      expect(room.publicCompleted.map(({ id }) => id)).toEqual(['finished']);
      expect(room.card.totalCount).toBe(1);
    }
  });

  it('한 책의 공개·비공개 재독과 ISBN 없는 책을 합쳐 양쪽의 권수를 일치시킨다', () => {
    const books = [reading({ id: 'one', isbn: 'same' })];
    const hidden = [
      reading({
        id: 'reread',
        isbn: 'same',
        title: '숨김 재독',
        is_public: false,
        completed_date: '2026-01-01',
        page_count: 300,
        rating: 5,
      }),
      reading({
        id: 'manual-one',
        title: '숨김 책 1',
        is_public: false,
        completed_date: null,
        completed_year: 2026,
        page_count: 200,
        is_life_book: true,
      }),
      reading({
        id: 'manual-two',
        title: '숨김 책 2',
        is_public: false,
      }),
    ];
    const owner = roomReadingData({
      ...info,
      audience: 'owner',
      books: [...books, ...hidden],
      privateRows: [],
    });
    const visitor = roomReadingData({
      ...info,
      audience: 'visitor',
      books,
      privateRows: hidden,
    });

    for (const room of [owner, visitor]) {
      expect(room.card).toMatchObject({ yearCount: 2, totalCount: 3 });
      expect(room.statistics.lifetimeCount).toBe(3);
      expect(room.completed).toHaveLength(3);
    }
    expect(owner.publicCompleted.map((book) => book.id)).toEqual(['one']);
    expect(owner.publicCompleted[0]).toMatchObject({ rating: 3, read_count: 1 });
    expect(visitor.publicCompleted).toEqual(owner.publicCompleted);
    expect(owner.statistics.scope).toBe('all');
    expect(owner.statistics.overall.journey.totalPages).toBe(600);
    expect(owner.statistics.overall.journey.lifeBookCount).toBe(1);
    expect(owner.statistics.years.map(({ year }) => year)).toContain(2026);
    expect(visitor.statistics.scope).toBe('public');
    expect(visitor.statistics.overall.journey.totalPages).toBe(100);
    expect(visitor.statistics.overall.journey.lifeBookCount).toBe(0);
    expect(visitor.statistics.years.map(({ year }) => year)).not.toContain(
      2026
    );
    expect(visitor.completed.filter((book) => book.is_masked)).toHaveLength(2);
    expect(JSON.stringify(visitor)).not.toContain('숨김');
  });

  it('인생책 표시는 유지하면서 전체·연도별 평점을 실제 점수에 포함한다', () => {
    const old = reading({ id: 'old', isbn: 'reread', rating: 5, is_life_book: true });
    const latest = reading({ id: 'latest', isbn: 'reread', rating: 4, completed_date: '2026-02-01' });
    const favorite = reading({ id: 'favorite', rating: 5, is_life_book: true, completed_date: '2026-03-01' });
    const privateFavorite = reading({ id: 'private', rating: 5, is_life_book: true, is_public: false, completed_date: '2026-04-01' });
    const unrated = reading({ id: 'unrated', rating: null });
    const books = [old, latest, favorite, privateFavorite, unrated];
    const owner = roomReadingData({ ...info, audience: 'owner', books, privateRows: [] });
    const visitor = roomReadingData({ ...info, audience: 'visitor', books, privateRows: [] });
    const counts = (ratings: typeof owner.statistics.ratings) => ratings.map(({ count }) => count);

    expect(counts(owner.statistics.ratings)).toEqual([3, 2, 1, 0, 0, 0, 1]);
    expect(counts(visitor.statistics.ratings)).toEqual([2, 1, 1, 0, 0, 0, 1]);
    expect(owner.statistics.years.map(({ year, ratings }) => [year, counts(ratings)])).toEqual([
      [2025, [1, 1, 0, 0, 0, 0, 1]],
      [2026, [2, 2, 1, 0, 0, 0, 0]],
    ]);
  });

  it('공유할 책이 없으면 소유자에게만 완독 기록을 반환한다', () => {
    const owner = roomReadingData({
      ...info,
      audience: 'owner',
      privateRows: [],
      books: [reading({
        id: 'private',
        is_public: false,
        is_life_book: true,
        rating: 5,
        completed_date: '2026-06-12',
      })],
    });
    expect(owner.card.yearBook).not.toBeNull();
    expect(owner.completed).toHaveLength(1);
    expect(owner.publicCompleted).toEqual([]);
  });

  it('빈 서재와 연도를 모르는 완독을 처리한다', () => {
    const empty = roomReadingData({
      ...info,
      audience: 'owner',
      books: [],
      privateRows: [],
    });
    expect(empty.card).toMatchObject({ totalCount: 0, yearCount: 0 });
    const undated = roomReadingData({
      ...info,
      audience: 'owner',
      books: [reading({ id: 'undated', completed_date: null })],
      privateRows: [],
    });
    expect(undated.card).toMatchObject({ totalCount: 1, yearCount: 0 });
    expect(undated.statistics.years).toEqual([]);
  });
});

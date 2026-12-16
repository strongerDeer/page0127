import { renderToStaticMarkup } from 'react-dom/server';

import { describe, expect, it } from 'vitest';

import { createTestBook } from '@/entities/book/model/createTestBook';

import {
  recentRoomBadges,
  roomBadgeReason,
} from '@/features/growing-library/model/roomBadge';

import { BadgeCollection } from '../ui/BadgeCollection';
import { BadgeSummary } from '../ui/BadgeSummary';
import { getBadgeEvidence } from './badgeEvidence';
import { computeBadges } from './badges';
import { newlyEarnedBadges } from './newlyEarned';

import type { Book } from '@/entities/book';

const input = (books: Book[]) => ({
  books,
  readingGoal: null,
  firstTasteAnalysisAt: null,
});
const series = (name: string, count: number, author = '김작가') =>
  Array.from({ length: count }, (_, index) =>
    createTestBook({
      title: `${name} ${index + 1}`,
      author,
      completed_date: new Date(Date.UTC(2023, 0, index + 1))
        .toISOString()
        .slice(0, 10),
    })
  );

const getBadge = (books: Book[]) =>
  computeBadges(input(books)).find((badge) => badge.id === 'series-reader')!;

describe('다음 권 주세요', () => {
  it.each([
    [3, 1, 5],
    [5, 2, 10],
    [10, 3, 30],
    [30, 4, 50],
    [50, 5, null],
  ])('같은 시리즈 %i권에서 %i단계를 달성한다', (target, level, next) => {
    const books = series('달의 도시', target);
    const before = getBadge(books.slice(0, -1));
    const after = getBadge(books.toReversed());
    const last = books.at(-1)!;

    expect(before.progress).toEqual({ current: target - 1, target });
    expect(after).toMatchObject({
      earned: true,
      earnedAt: last.completed_date,
      book: { id: last.id, title: last.title },
      level,
      progress: next === null ? null : { current: target, target: next },
    });
    expect(after.stages?.[level - 1]).toEqual({
      value: target,
      earnedAt: last.completed_date,
      book: { id: last.id, title: last.title },
    });
    expect(newlyEarnedBadges([before], [after])).toEqual([after]);
  });

  it('작품명이나 저자가 다른 시리즈의 권수를 합치지 않는다', () => {
    const books = [
      ...series('밤의 항해', 2),
      ...series('별의 항해', 2),
      ...series('밤의 항해', 2, '다른 작가'),
    ];

    expect(getBadge(books)).toMatchObject({
      earned: false,
      progress: { current: 2, target: 3 },
    });
  });

  it('선두 시리즈를 근거로 고르고, 같은 권수라면 먼저 도달한 시리즈를 쓴다', () => {
    const long = series('달의 도시', 5);
    const other = series('해의 도시', 5).map((book) => ({
      ...book,
      completed_date: book.completed_date!.replace('2023-01', '2023-02'),
    }));
    const books = [...other, ...long];
    const badge = getBadge(books);

    expect(badge.book?.id).toBe(long[4]!.id);
    expect(badge.stages?.[0]?.book?.id).toBe(long[2]!.id);
    expect(
      getBadgeEvidence(badge, input(books))?.books.map((book) => book.id)
    ).toEqual(long.map((book) => book.id));
  });

  it('권 번호가 불명확하거나 단독 제목이면 진행도에 반영하지 않는다', () => {
    const books = ['1984', '1Q84', 'Catch-22', '입문 2.0', '달과 7'].map(
      (title) => createTestBook({ title, author: '김작가' })
    );
    expect(getBadge(books).progress).toEqual({ current: 0, target: 3 });
  });

  it('재독과 동일 권의 판본을 합치고 공개 완독만 서재와 근거에 표시한다', () => {
    const first = createTestBook({
      title: '푸른 숲 제1권',
      author: '김작가',
      completed_date: '2022-03-02',
      category: '소설',
    });
    const second = createTestBook({
      author: first.author,
      title: '푸른 숲 (02)',
      completed_date: '2022-03-03',
      category: '만화',
    });
    const third = createTestBook({
      author: first.author,
      title: '푸른 숲 Vol.3',
      completed_date: '2022-03-06',
      category: null,
    });
    const books = [
      first,
      second,
      createTestBook({
        author: first.author,
        title: '푸른 숲 Vol.1 (개정판)',
        completed_date: '2022-03-04',
      }),
      createTestBook({
        author: first.author,
        title: '푸른 숲 4권',
        isbn: second.isbn,
        completed_date: '2022-03-05',
      }),
      createTestBook({
        ...third,
        id: 'private',
        title: '푸른 숲 9권',
        is_public: false,
      }),
      createTestBook({
        ...third,
        id: 'reading',
        title: '푸른 숲 8권',
        status: 'reading',
      }),
    ];

    expect(getBadge(books)).toMatchObject({
      earned: false,
      progress: { current: 2, target: 3 },
    });
    const after = input([...books, third]);
    const badge = getBadge(after.books);
    expect(badge.book?.id).toBe(third.id);
    expect(getBadgeEvidence(badge, after)).toMatchObject({
      milestone: { count: 3, label: '3권' },
      books: [first, second, third].map(({ id, title }) => ({ id, title })),
    });
    for (const html of [
      renderToStaticMarkup(
        <BadgeCollection {...after} isOwner={false} username='reader' />
      ),
      renderToStaticMarkup(
        <BadgeSummary {...after} isOwner={false} username='reader' />
      ),
    ]) {
      expect(html).toContain('다음 권 주세요');
      expect(html).toContain('series-reader-art-v1');
      expect(html).not.toContain('푸른 숲 9권');
    }
    const roomBadge = recentRoomBadges(after).find(
      (item) => item.id === 'series-reader'
    )!;
    expect(roomBadge.book).toEqual({ id: third.id, title: third.title });
    expect(roomBadgeReason(roomBadge)).toBe(
      '한 시리즈의 서로 다른 권을 3권 완독'
    );
    expect(
      recentRoomBadges(input(books)).some((item) => item.id === 'series-reader')
    ).toBe(false);
  });
});

import { describe, expect, it } from 'vitest';

import { createTestBook } from '@/entities/book/model/createTestBook';

import { sortLibraryByCatalog } from '@/features/stats/model/catalogSort';

import { blueBookcase, walnutBookcase } from '../config/walnutBookcase';
import {
  orderShelfBooksBySeries,
  planUnexpandedRoom,
  planWideRoom,
  recentShelfBooks,
} from './roomGrowthLayout';
import { toRoomShelfBooks } from './roomSeriesOrder';
import { toSharedShelfBooks } from './toShelfBook';

const ids = (items: { id: string }[]) => items.map(({ id }) => id);
const ten = createTestBook({ isbn: '9788937460104', category: null });
const two = createTestBook({ isbn: '978-89-374-6002-9', category: null });
const single = createTestBook({ publisher: '다른 출판사', category: null });

describe('자라는 서재 시리즈순', () => {
  it('원래 순서를 보존하고 권차와 일반 도서의 순서는 일반 서재를 따른다', () => {
    const books = [single, ten, createTestBook({ publisher: '가나다' }), two];
    const shelf = toRoomShelfBooks(books, new Map());
    const sorted = orderShelfBooksBySeries(shelf);
    expect(ids(sorted)).toEqual(ids(sortLibraryByCatalog(books, 'series')));
    expect(ids(sorted.slice(0, 2))).toEqual([two.id, ten.id]);
    expect(ids(shelf)).toEqual(ids(books));
    expect(sorted[0]).not.toHaveProperty('isbn');
    expect(sorted[0]).not.toHaveProperty('publisher');
  });

  it('방문자와 공유 장면에서 가린 책은 원본 시리즈 위치를 드러내지 않는다', () => {
    const hidden = { ...two, is_public: false };
    const owner = toRoomShelfBooks([hidden, single, ten], new Map());
    const visitor = toRoomShelfBooks([{ ...hidden, is_masked: true }, single, ten], new Map());
    const shared = toSharedShelfBooks(owner, toRoomShelfBooks([single, ten], new Map()));
    expect(orderShelfBooksBySeries(owner)[0].id).toBe(hidden.id);
    for (const shelf of [visitor, shared]) {
      const sorted = orderShelfBooksBySeries(shelf);
      expect(ids(sorted.slice(0, 2))).toEqual([ten.id, single.id]);
      expect(sorted[2].is_masked).toBe(true);
      expect(sorted[2]).not.toHaveProperty('seriesRank');
    }
  });

  it('먼저 최근 500권을 정하고 그 안에서만 시리즈순으로 바꾼다', () => {
    const shelf = toRoomShelfBooks([two, ...Array.from({ length: 499 }, () => createTestBook()), ten], new Map());
    const sorted = orderShelfBooksBySeries(recentShelfBooks(shelf));
    expect(sorted).toHaveLength(500);
    expect(sorted[0].id).toBe(ten.id);
    expect(ids(sorted)).not.toContain(two.id);
  });

  it.each([blueBookcase, walnutBookcase])('기본·확장 책장 모두 아래부터 한 줄씩 왼쪽에서 오른쪽으로 채운다', (art) => {
    for (const count of [96, 290, 500]) {
      const books = Array.from({ length: count }, (_, i) => createTestBook({
        id: String(i), thickness_mm: 36,
      }));
      books[0] = ten;
      books[count - 1] = two;
      const shelf = toRoomShelfBooks(books, new Map());
      for (const ordered of [shelf, orderShelfBooksBySeries(shelf)]) {
        const options = { reserveDeskCalendar: true };
        const { plan, expanded } = count === 96
          ? { plan: planUnexpandedRoom(ordered, options), expanded: undefined }
          : planWideRoom(ordered, art, options);
        const rows = expanded ? [
          ...expanded.wings.left.slice(0, -1).flatMap((left, i) => [
            left, plan.wall[i * 2], plan.wall[i * 2 + 1], expanded.wings.right[i],
          ]),
          expanded.wings.left.at(-1)!, ...plan.upper, expanded.wings.right.at(-1)!,
          ...expanded.top.map(({ row }) => row),
        ] : [...plan.wall, ...plan.upper];
        expect(rows.flatMap(({ slots }) => slots.map(({ book }) => book.id))).toEqual(ids(ordered));
      }
    }
  });
});

import { describe, expect, it } from 'vitest';

import { createTestBook } from '@/entities/book/model/createTestBook';

import { blueBookcase } from '../config/walnutBookcase';
import { groupShelfBooksByCategory, planUnexpandedRoom, planWideRoom } from './roomGrowthLayout';
import {
  allocate,
  LAST_STAGE,
  roomPlan,
  SHELF_CATEGORY_DIVIDER_GAP,
  SHELF_CATEGORY_DIVIDER_SIZE,
  type ShelfBook,
} from './shelfLayout';
import { toShelfBook } from './toShelfBook';

const book = (id: string, category?: string | null): ShelfBook => ({
  id,
  title: id,
  category,
  kind: 'spine',
  color: '#57432b',
  w: 17,
  h: 210,
  art: null,
});

it('첫 표지 한 권을 벽 선반 가운데에 바닥과 맞춰 세운다', () => {
  const cover = { ...book('first'), kind: 'cover' as const, w: 140 };
  const plan = planUnexpandedRoom([cover], {});
  const [row] = plan.wall;
  const [slot] = row.slots;

  expect(plan.remainder).toEqual([]);
  expect(row.slots).toHaveLength(1);
  expect(slot.book).toBe(cover);
  expect(slot.x + slot.w / 2).toBeCloseTo((row.l + row.r) / 2);
  expect(slot.y + slot.h).toBeCloseTo(row.b);
});

describe('처음부터 같은 책등·표지 기준', () => {
  const books = Array.from({ length: 6 }, (_, i) =>
    toShelfBook(createTestBook({
      id: String(i), rating: 4, is_life_book: false,
      cover_image: 'cover.jpg', spine_image: 'spine.jpg', thickness_mm: 18,
    }))
  );

  it.each([1, 2, 3, 4, 5, 6])('%i권 모두 책등으로 꽂고 등장 연출용 표지를 유지한다', (count) => {
    const plan = planUnexpandedRoom(books.slice(0, count), {});
    expect(plan.wall).toHaveLength(1);
    const [row] = plan.wall;
    expect(row.slots).toHaveLength(count);
    for (const slot of row.slots) {
      expect(slot.book.kind).toBe('spine');
      expect(slot.book.detail?.cover).toBeTruthy();
      expect(slot.y + slot.h).toBeCloseTo(row.b);
    }
  });

  it('별점 5점과 인생책만 표지로 남는다', () => {
    const items = [
      toShelfBook(createTestBook({ id: 'five', rating: 5 })),
      books[0],
      toShelfBook(createTestBook({ id: 'life', rating: 2, is_life_book: true })),
    ];
    const plan = planUnexpandedRoom(items, {});
    expect(plan.wall.flatMap(({ slots }) => slots.map(({ book }) => book.kind)))
      .toEqual(['cover', 'spine', 'cover']);
  });
});

describe('카테고리순 책장', () => {
  it('기존 대분류에 맞게 묶고 같은 카테고리 안에서는 원래 완독 순서를 유지한다', () => {
    const books = [
      book('private', null),
      book('novel-1', '국내도서>소설/시/희곡>한국소설'),
      book('comic', '국내도서>학습만화>컴퓨터'),
      book('novel-2', '국내도서-소설/시/희곡'),
      book('essay', '에세이'),
      book('unclassified'),
    ];
    const ids = (items: readonly ShelfBook[]) => items.map(({ id }) => id);

    expect(ids(groupShelfBooksByCategory(books).books)).toEqual([
      'novel-1', 'novel-2', 'essay', 'comic', 'private', 'unclassified',
    ]);
    expect(ids(books)).toEqual([
      'private', 'novel-1', 'comic', 'novel-2', 'essay', 'unclassified',
    ]);
  });

  it('가운데 책장이 가득 차면 선택한 정렬에서 이어지는 책을 확장 칸에 꽂는다', () => {
    const books = Array.from({ length: 340 }, (_, index): ShelfBook => ({
      ...book(String(index), index < 180 ? '소설' : '에세이'),
      w: 28,
    }));
    const shelfIds = ({ plan }: ReturnType<typeof planWideRoom>) =>
      [...plan.wall, ...plan.upper].flatMap(({ slots }) =>
        slots.map(({ book }) => book.id)
      );

    const completed = planWideRoom(books, blueBookcase);
    const byCategory = planWideRoom(books, blueBookcase, { centerOrder: 'start' });

    expect(completed.overflow).toBe(0);
    expect(byCategory.overflow).toBe(0);
    expect(shelfIds(completed)[0]).not.toBe(books[0].id);
    expect(shelfIds(byCategory)[0]).toBe(books[0].id);
    expect(byCategory.expanded.wings.left[0].slots[0].book.id).toBe(books[shelfIds(byCategory).length].id);
  });

  it('분야 첫 책 옆에만 전체 권수 박스를 두고 다른 줄에는 반복하지 않는다', () => {
    const { books, dividers } = groupShelfBooksByCategory([
      book('novel-1', '소설'),
      book('essay', '에세이'),
      book('novel-2', '소설'),
      book('novel-3', '소설'),
    ]);
    const frames = [
      { label: '첫 칸', l: 0, r: 34, t: 0, b: 64 },
      { label: '둘째 칸', l: 0, r: 72, t: 0, b: 64 },
    ];
    const { rows, remainder } = allocate(frames, books, 'pack', undefined, dividers);

    expect(remainder).toEqual([]);
    expect(rows.map(({ slots }) => slots.map(({ book, categoryDivider }) => [
      book.id,
      categoryDivider,
    ]))).toEqual([
      [
        ['novel-1', { label: '소설/시/희곡', count: 3 }],
        ['novel-2', undefined],
      ],
      [
        ['novel-3', undefined],
        ['essay', { label: '에세이', count: 1 }],
      ],
    ]);

    const [novel, essay] = rows[1].slots;
    const dividerLeft = essay.x - SHELF_CATEGORY_DIVIDER_SIZE - SHELF_CATEGORY_DIVIDER_GAP;
    expect(dividerLeft).toBeGreaterThan(novel.x + novel.w);
    expect(essay.x + essay.w).toBeLessThan(frames[1].r);
    expect(allocate(frames, books, 'pack').rows.flatMap(({ slots }) => slots)
      .every(({ categoryDivider }) => !categoryDivider)).toBe(true);
  });

  it('분야 박스와 책 한 권이 함께 들어갈 공간이 없으면 둘 다 다음 칸으로 넘긴다', () => {
    const { books, dividers } = groupShelfBooksByCategory([book('essay', '에세이')]);
    const frames = [
      { label: '좁은 칸', l: 0, r: 25, t: 0, b: 40 },
      { label: '다음 칸', l: 0, r: 42, t: 0, b: 40 },
    ];
    const { rows, remainder } = allocate(frames, books, 'pack', undefined, dividers);

    expect(rows[0].slots).toEqual([]);
    expect(rows[1].slots[0]).toMatchObject({
      book: { id: 'essay' },
      categoryDivider: { label: '에세이', count: 1 },
    });
    expect(remainder).toEqual([]);
  });

  it('169권이 기존 책장에 들어가면 카테고리 정렬과 인생책으로 인해 확장하지 않는다', () => {
    const books = Array.from({ length: 169 }, (_, index) =>
      book(String(index), index < 84 ? '소설' : '에세이')
    );
    books[0].detail = {
      author: null, cover: null, rating: 5, lifeBook: true, review: null, completedOn: null,
    };
    const grouped = groupShelfBooksByCategory(books);
    const ids = [books[0].id];
    expect(planUnexpandedRoom(books, { featuredLifeBookIds: ids }).remainder).toEqual([]);
    const category = planUnexpandedRoom(grouped.books, {
      featuredLifeBookIds: ids,
      categoryDividers: grouped.dividers,
    });
    expect(category.remainder).toEqual([]);
  });

  it('분류 표지 때문에 공간이 모자라면 책장 폭을 유지하고 분류 라벨만 붙인다', () => {
    const categories = ['소설', '에세이', '디자인', '컴퓨터/IT', '여행', '역사'];
    const books = Array.from({ length: 326 }, (_, index) =>
      book(String(index), categories[index % categories.length])
    );
    const grouped = groupShelfBooksByCategory(books);
    const options = { centerOrder: 'start' as const, categoryDividers: grouped.dividers };

    expect(roomPlan(LAST_STAGE, grouped.books, { ...options, pack: true }).remainder.length)
      .toBeGreaterThan(0);

    const plan = planUnexpandedRoom(grouped.books, options);
    const slots = [...plan.wall, ...plan.upper].flatMap(({ slots }) => slots);
    expect(plan.remainder).toEqual([]);
    expect(slots.map(({ book }) => book.id)).toEqual(grouped.books.map(({ id }) => id));
    expect(slots.some(({ categoryDivider }) => categoryDivider)).toBe(false);
    expect(slots.flatMap(({ categoryLabel }) => categoryLabel ?? []))
      .toEqual([...grouped.dividers.values()]);
  });

  it('확장 선반에서 인생책은 정렬에 관계없이 같은 순서로 진열하며 분야 박스를 한 번만 둔다', () => {
    const books = Array.from({ length: 340 }, (_, index): ShelfBook => ({
      ...book(String(index), index < 170 ? '소설' : '에세이'),
      w: 28,
    }));
    const featured = [books[172], books[167], books[180]];
    for (const book of featured) {
      book.detail = {
        author: null, cover: null, rating: 5, lifeBook: true, review: null, completedOn: null,
      };
    }
    const grouped = groupShelfBooksByCategory(books);
    const plan = planWideRoom(grouped.books, blueBookcase, {
      centerOrder: 'start',
      categoryDividers: grouped.dividers,
      featuredLifeBookIds: featured.map(({ id }) => id),
    });
    const display = plan.plan.upper.find(({ label }) => label === plan.plan.lifeBookShelf?.label);
    expect(display?.slots.map(({ book }) => book.id)).toEqual(featured.map(({ id }) => id));
    const rows = [...plan.plan.wall, ...plan.plan.upper, ...plan.expanded.wings.left, ...plan.expanded.wings.right, ...plan.expanded.top.map(({ row }) => row)];
    const markers = rows.flatMap(({ slots }) => slots.flatMap(({ categoryDivider }) => categoryDivider ?? []));
    expect(markers).toEqual([
      { label: '소설/시/희곡', count: 169 },
      { label: '에세이', count: 168 },
    ]);
    expect(rows.flatMap(({ slots }) => slots).length).toBe(books.length);
  });
});

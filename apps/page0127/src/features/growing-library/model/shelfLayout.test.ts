import { describe, expect, it } from 'vitest';

import { blueBookcase } from '../config/walnutBookcase';
import {
  expandedGrowthPlan,
  placeWingBooks,
  planWideRoom,
  recentShelfBooks,
} from './roomGrowthLayout';
import { authorCollectionFor } from './roomPersonality';
import {
  allocate,
  CABINET_SHELVES,
  cycleBooks,
  displayShelfSlot,
  fillShelfRow,
  LAST_STAGE,
  ROOM_STAGES,
  roomPlan,
  SHELF_CATEGORY_DIVIDER_GAP,
  SHELF_CATEGORY_DIVIDER_SIZE,
  SHELF_PROFILE_FRAME,
  type ShelfBook,
  shelfCount,
  stageForBooks,
  UPPER_SHELVES,
  WALL_LEDGES,
  widePlan,
  WING_CAPACITY,
} from './shelfLayout';
import { shelfPropReservations } from './shelfPropReservations';
import { wingShelfDecor } from './wingShelfDecor';

const book = (i: number, extra: Partial<ShelfBook> = {}): ShelfBook => ({
  id: `b${i}`,
  title: `책 ${i}`,
  kind: 'spine',
  w: 20,
  h: 210,
  color: '#ccc',
  art: null,
  ...extra,
});
const many = (n: number, extra?: Partial<ShelfBook>) =>
  Array.from({ length: n }, (_, i) => book(i, extra));
const placed = (rows: { slots: unknown[] }[]) =>
  rows.reduce((n, row) => n + row.slots.length, 0);

describe('선반에 보이는 책등', () => {
  const slot = { book: book(1), x: 12, y: 20, w: 4, h: 40 };

  it('넓은 칸에서도 배치와 바닥선을 유지하고 높이만 최대 16% 키운다', () => {
    const shown = displayShelfSlot(slot, 0);
    expect(shown.h).toBeCloseTo(46.4);
    expect(shown.y + shown.h).toBeCloseTo(60);
    expect(shown.x).toBe(slot.x);
    expect(shown.w).toBe(slot.w);
    expect(shown.book).toBe(slot.book);
    expect(slot.h).toBe(40);
  });

  it('낮은 칸에서는 윗판 밑의 여백에 맞추고, 앞표지는 늘리지 않는다', () => {
    expect(displayShelfSlot(slot, 13).y).toBeCloseTo(18);
    expect(displayShelfSlot(slot, 18)).toBe(slot);
    const cover = { ...slot, book: book(2, { kind: 'cover' }) };
    expect(displayShelfSlot(cover, 0)).toBe(cover);
  });
});

describe('선반 중간에 예약한 공간', () => {
  it('예약 구간 양옆에 분야 구분판과 책을 배치한다', () => {
    const [a, b, c] = many(3, { w: 100 });
    const dividers = new Map([[b.id, { label: '인문학', count: 2 }]]);
    const [row] = allocate(
      [{ l: -25, r: 115, t: 218, b: 274, label: '상단', bookGap: { l: 5, r: 49 } }],
      [a, b, c],
      'pack',
      undefined,
      dividers
    ).rows;

    expect(row.slots).toHaveLength(3);
    expect(row.slots[0].x + row.slots[0].w).toBeLessThanOrEqual(5);
    expect(row.slots[1].x - SHELF_CATEGORY_DIVIDER_SIZE - SHELF_CATEGORY_DIVIDER_GAP)
      .toBeGreaterThanOrEqual(49);
  });

});

describe('확장 책장의 실제 폭', () => {
  it.each(['left', 'right'] as const)('%s은 이어진 선반 폭으로 같은 두께 책을 두 권 더 꽂는다', (side) => {
    const books = many(500, { w: 39 });
    const original = allocate([CABINET_SHELVES[side][0]], books, 'pack').rows[0];
    const result = expandedGrowthPlan(books, blueBookcase);
    const outer = result.expanded.wings[side][0];
    expect(outer.slots.length - original.slots.length).toBe(2);
    expect(outer.slots.every(({ w }) => w === original.slots[0].w)).toBe(true);
  });

  it.each([true, false])('달력 표시 %s에서 프로필 액자 자리를 확보하고 책을 모두 보존한다', (reserveDeskCalendar) => {
    const books = many(500, { w: 39 });
    const { plan, expanded, overflow } = planWideRoom(books, blueBookcase, {
      reserveDeskCalendar,
      reserveProfileFrame: true,
    });
    const profile = plan.shelfProfile!;
    const row = plan.wall[0];
    expect(profile.shelfLabel).toBe(row.label);
    expect(profile.bottom).toBe(row.b);
    expect(profile.bookRight).toBeLessThan(profile.cx - SHELF_PROFILE_FRAME.w / 2);
    expect(row.slots.every(({ x, w }) => x + w <= profile.bookRight)).toBe(true);
    if (plan.deskCalendar) {
      expect(profile.cx + SHELF_PROFILE_FRAME.w / 2).toBeCloseTo(plan.deskCalendar.bookRight);
    }
    expect(expanded.top.every(({ row }) => !row.bookGap)).toBe(true);
    const allRows = [...Object.values(expanded.wings).flat(), ...expanded.top.map(({ row }) => row), ...plan.wall, ...plan.upper];
    expect(allRows.flatMap(({ slots }) => slots.map(({ book }) => book.id))).toEqual(books.map(({ id }) => id));
    expect(overflow).toBe(0);
  });
});

describe('양쪽 확장 책장 소품', () => {
  it('향수 네 병과 사선 석고상 세 개를 각각 한 칸에 놓는다', () => {
    const { rows } = placeWingBooks('right', [], blueBookcase);
    const decorations = wingShelfDecor('right', rows);
    expect(decorations.map(({ id, objects }) => [id, objects.length])).toEqual([
      ['casts', 3],
      ['tissue-case', 1],
      ['tulips', 1],
      ['perfume', 4],
      ['armillary', 1],
    ]);
    const perfumes = decorations.find(({ id }) => id === 'perfume')!.objects;
    expect(Math.max(...perfumes.map(({ part }) => part.h))).toBeLessThan(35);
    expect(new Set(perfumes.map(({ bottom }) => bottom)).size).toBe(4);
    decorations.forEach(({ objects }, index) => {
      for (const { bottom } of objects) {
        expect(rows[index].b - bottom).toBeGreaterThanOrEqual(1);
        expect(rows[index].b - bottom).toBeLessThan(3);
      }
    });
  });

  it('책이 한 권이라도 놓이는 칸의 소품만 사라진다', () => {
    const { rows } = placeWingBooks('right', [book(0)], blueBookcase);
    expect(wingShelfDecor('right', rows).map(({ id }) => id)).toEqual([
      'tissue-case',
      'tulips',
      'perfume',
      'armillary',
    ]);
    const full = placeWingBooks('right', many(500), blueBookcase);
    expect(wingShelfDecor('right', full.rows)).toEqual([]);
  });

  it('양쪽의 빈 칸에 서로 다른 소품을 두고 서재 취향 소품과 겹치지 않는다', () => {
    const left = placeWingBooks('left', [], blueBookcase).rows;
    const right = placeWingBooks('right', [], blueBookcase).rows;
    const leftDecor = wingShelfDecor('left', left, 'photo-album');
    const rightDecor = wingShelfDecor('right', right);
    expect(leftDecor).toHaveLength(left.length);
    expect(rightDecor).toHaveLength(right.length);
    const ids = [...leftDecor, ...rightDecor].flatMap(({ objects }) =>
      objects.map(({ id }) => id)
    );
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).not.toContain('photo-album');
    expect(ids).toContain('knitting');
    expect(ids).toContain('document-tray');
    expect(ids).not.toContain('david-plaster-bust-v2');
  });
});

describe('고정 탁상 달력', () => {
  const options = { pack: true, reserveDeskCalendar: true, showBookends: true };

  it('벽 달력이 가려지는 3단부터 서랍장 바로 위에서 위치를 유지한다', () => {
    const books = many(360);
    expect(roomPlan(4, books, options).deskCalendar).toBeUndefined();

    for (const stage of [5, 6, LAST_STAGE]) {
      const plan = roomPlan(stage, books, options);
      const calendar = plan.deskCalendar!;
      expect(calendar.shelfLabel).toBe('왼쪽 1단');
      const row = plan.wall[0];
      expect(calendar.bottom).toBe(row.b);
      expect(row.slots.length).toBeGreaterThan(0);
      expect(row.slots.every(({ x, w }) => x + w <= calendar.bookRight)).toBe(
        true
      );
      expect(plan.bookendShelf?.label).not.toBe(row.label);
      expect(
        placed([...plan.wall, ...plan.upper]) + plan.remainder.length
      ).toBe(books.length);
    }
  });

  it('6단까지 확장돼도 가운데 왼쪽 맨 아래에 달력을 두고 500권을 순서대로 꽂는다', () => {
    const books = many(500, { w: 60 });
    const { plan, expanded, overflow } = planWideRoom(
      books,
      blueBookcase,
      options
    );
    const calendar = plan.deskCalendar!;
    const row = plan.wall[0];
    expect(calendar.shelfLabel).toBe('왼쪽 1단');
    expect(row.label).toBe(calendar.shelfLabel);
    expect(calendar.bottom).toBe(row.b);
    expect(row.slots.every(({ x, w }) => x + w <= calendar.bookRight)).toBe(
      true
    );
    expect(expanded?.top).toHaveLength(5);
    expect(overflow).toBe(0);
    const arranged = [
      ...expanded!.wings.left,
      ...expanded!.wings.right,
      ...expanded!.top.map(({ row }) => row),
      ...plan.wall,
      ...plan.upper,
    ].flatMap(({ slots }) => slots.map(({ book }) => book.id));
    expect(arranged).toEqual(books.map(({ id }) => id));
  });
});

describe('성장 단계 고르기(꽉 채워 다 들어가는 가장 작은 단계)', () => {
  it('0권·1권은 벽 선반 1단 — 첫 책이 꽂힐 자리', () => {
    expect(stageForBooks([])).toBe(1);
    expect(stageForBooks(many(1))).toBe(1);
  });

  it('벽 선반 1단이 꽉 찰 때까지는 다음 단계로 가지 않는다', () => {
    const oneLedge = roomPlan(1, many(100), { pack: true });
    const fits = placed(oneLedge.wall);
    // 20mm 책이면 시안 기준(8권)보다 많이 들어간다
    expect(fits).toBeGreaterThan(8);
    expect(stageForBooks(many(fits))).toBe(1);
    expect(stageForBooks(many(fits + 1))).toBe(2);
  });

  it('첫 표지 두 권과 보통 두께의 책 한 권은 아래 선반에 함께 꽂는다', () => {
    const firstBooks = [...many(2, { kind: 'cover', w: 140 }), book(2)];
    expect(stageForBooks(firstBooks.slice(0, 2))).toBe(1);
    expect(stageForBooks(firstBooks)).toBe(1);

    const nextBook = book(3, { kind: 'cover', w: 140 });
    const books = [...firstBooks, nextBook];
    const stage = stageForBooks(books);
    expect(stage).toBe(2);
    expect(
      roomPlan(stage, books, { pack: true }).wall.map((row) =>
        row.slots.map((slot) => slot.book)
      )
    ).toEqual([firstBooks, [nextBook]]);
  });

  it('같은 권수라도 넓은 표지 책이 많으면 더 큰 단계가 된다', () => {
    const spines = many(10);
    const covers = many(10, { kind: 'cover', w: 140 });
    expect(stageForBooks(covers)).toBeGreaterThan(stageForBooks(spines));
  });

  it('벽 선반을 채우면 좌우 1단이 함께 생기고 둘 다 찬 뒤에 좌우 2단이 생긴다', () => {
    const fullLedges = roomPlan(2, many(1000), { pack: true });
    const firstBooks = many(placed(fullLedges.wall) + 1);
    const firstStage = stageForBooks(firstBooks);
    expect(
      roomPlan(firstStage, firstBooks, { pack: true }).wall.map(
        ({ label }) => label
      )
    ).toEqual(['왼쪽 1단', '오른쪽 1단']);

    const fullPair = roomPlan(firstStage, many(1000), { pack: true });
    const pairCount = placed(fullPair.wall);
    expect(stageForBooks(many(pairCount))).toBe(firstStage);
    const nextBooks = many(pairCount + 1);
    const nextPlan = roomPlan(stageForBooks(nextBooks), nextBooks, {
      pack: true,
    });
    expect(nextPlan.wall.map(({ label }) => label)).toEqual([
      '왼쪽 1단',
      '오른쪽 1단',
      '왼쪽 2단',
      '오른쪽 2단',
    ]);
    expect(nextPlan.wall[2].slots[0].book).toBe(nextBooks[pairCount]);
    expect(nextPlan.wall[3].slots).toHaveLength(0);
  });

  it('양쪽 책장 4단에도 다 안 들어가면 창 위 3칸까지 연 11칸 벽장', () => {
    const full = roomPlan(LAST_STAGE - 1, many(1000), { pack: true });
    const fits = placed(full.wall);
    expect(stageForBooks(many(fits))).toBe(LAST_STAGE - 1);
    expect(stageForBooks(many(fits + 1))).toBe(LAST_STAGE);
    expect(stageForBooks(many(5000))).toBe(LAST_STAGE);
  });
});

describe('꽉 채우기(pack)', () => {
  it('앞 칸 폭이 찰 때까지 채우고 넘치는 책만 다음 칸으로 간다', () => {
    const plan = roomPlan(2, many(20), { pack: true });
    const [first, second] = plan.wall;
    const last = first.slots[first.slots.length - 1];
    // 첫 칸에 책 한 권 더 들어갈 자리가 없다
    expect(last.x + last.w + 0.2 + 20 * 0.18).toBeGreaterThan(first.r - 1.1);
    expect(first.slots.length + second.slots.length).toBe(20);
    expect(first.slots.length).toBeGreaterThan(second.slots.length);
  });

  it('양쪽 책장은 아래 단부터 왼쪽 → 오른쪽 → 한 단 위 순서로 채운다', () => {
    const plan = roomPlan(5, many(80), { pack: true });
    const filled = plan.wall
      .filter((row) => row.slots.length > 0)
      .map((row) => row.label);
    expect(filled.slice(0, 3)).toEqual(['왼쪽 1단', '오른쪽 1단', '왼쪽 2단']);
  });

  it('단계 권수로 자르지 않는다 — 칸에 들어가는 만큼 꽂는다', () => {
    const plan = roomPlan(1, many(12), { pack: true });
    expect(placed(plan.wall)).toBe(12);
    expect(plan.remainder).toHaveLength(0);
  });
});

describe('첫 책 배치', () => {
  it('1권이면 벽 선반 1단(아래 선반) 첫자리에 선다', () => {
    const plan = roomPlan(stageForBooks([book(0)]), [book(0)], { pack: true });
    expect(plan.wall).toHaveLength(1);
    expect(plan.wall[0].label).toBe('벽 선반 1');
    const [slot] = plan.wall[0].slots;
    expect(slot.book.id).toBe('b0');
    expect(slot.x).toBeCloseTo(WALL_LEDGES[0].l + 1.4);
    // 책 바닥이 선반 판에 닿는다
    expect(slot.y + slot.h).toBeCloseTo(WALL_LEDGES[0].b);
  });

  it('데모 단계(pack 아님)는 시안처럼 두 선반에 권수로 고르게 나눈다', () => {
    const plan = roomPlan(2, many(12));
    expect(plan.wall.map((row) => row.slots.length)).toEqual([6, 6]);
  });
});

describe('allocate', () => {
  it('칸보다 높은 책은 꽂지 않고 남긴다', () => {
    const { rows, remainder } = allocate(
      [WALL_LEDGES[0]],
      [book(0, { h: 400 })]
    );
    expect(rows[0].slots).toHaveLength(0);
    expect(remainder).toHaveLength(1);
  });

  it('책등 옆에 앞표지를 세워도 두 권 사이를 비워 두지 않는다', () => {
    const [spine, cover] = allocate(
      [CABINET_SHELVES.left[0]],
      [book(0, { w: 22 }), book(1, { kind: 'cover', w: 132 })],
      'pack'
    ).rows[0].slots;
    expect(cover.x).toBeCloseTo(spine.x + spine.w);
  });

  it('칸 폭을 넘으면 다음 칸으로 넘긴다', () => {
    const { rows, remainder } = allocate([WALL_LEDGES[0]], many(30));
    const row = rows[0];
    const last = row.slots[row.slots.length - 1];
    expect(last.x + last.w).toBeLessThanOrEqual(row.r);
    expect(rows[0].slots.length + remainder.length).toBe(30);
  });

  it('책은 넣은 순서 그대로 왼쪽부터 꽂힌다', () => {
    const { rows } = allocate(
      CABINET_SHELVES.left.slice(0, 2),
      many(10),
      'count'
    );
    const ids = rows.flatMap((row) => row.slots.map((slot) => slot.book.id));
    expect(ids).toEqual(many(10).map((b) => b.id));
  });
});

describe('꽂은 책 끝 여백', () => {
  it('달력 자리를 남겨 두고 책등만 늘린다', () => {
    const frame = CABINET_SHELVES.left[0];
    const cover = book(10, { kind: 'cover', w: 130 });
    const {
      rows: [row],
    } = allocate([frame], [...many(16, { demo: true }), cover], 'pack');
    const right = frame.r - 21;
    const filled = fillShelfRow(row, right);
    const last = filled.slots.at(-1)!;
    expect(last.x + last.w).toBeCloseTo(right);
    expect(last.w).toBeCloseTo(130 * 0.18);
    expect(filled.slots.map(({ h, y }) => ({ h, y }))).toEqual(
      row.slots.map(({ h, y }) => ({ h, y }))
    );
  });

  it('실제 책은 거의 찬 칸에서도 기록한 두께를 유지한다', () => {
    const frame = CABINET_SHELVES.left[0];
    const {
      rows: [row],
    } = allocate([frame], many(24), 'pack');
    expect(fillShelfRow(row)).toBe(row);
  });

  it('책이 몇 권만 꽂힌 칸과 앞표지만 있는 칸은 넓히지 않는다', () => {
    const frame = CABINET_SHELVES.left[0];
    const {
      rows: [sparse],
    } = allocate([frame], many(3));
    const {
      rows: [covers],
    } = allocate([frame], many(4, { kind: 'cover', w: 130 }));
    expect(fillShelfRow(sparse)).toBe(sparse);
    expect(fillShelfRow(covers)).toBe(covers);
  });
});

describe('11칸 벽장', () => {
  it('169권까지는 창 위 3칸이 비어 있다', () => {
    const plan = roomPlan(LAST_STAGE, many(169));
    expect(placed(plan.wall)).toBe(169);
    expect(placed(plan.upper)).toBe(0);
  });

  it('170권째부터 창 위 3칸으로 올라간다', () => {
    const plan = roomPlan(LAST_STAGE, many(180));
    expect(placed(plan.wall)).toBe(169);
    expect(placed(plan.upper)).toBe(11);
    expect(plan.upper).toHaveLength(UPPER_SHELVES.length);
  });

  it('세계지도 칸을 비우고 실제 책을 순서대로 다음 칸이나 남은 목록으로 보낸다', () => {
    const books = many(500);
    const normal = roomPlan(LAST_STAGE, books, { pack: true });
    const withMap = roomPlan(LAST_STAGE, books, {
      pack: true,
      reserveTravelMap: true,
    });
    expect(normal.upper.at(-1)?.slots.length).toBeGreaterThan(0);
    expect(withMap.travelMapShelf).toEqual(UPPER_SHELVES[2]);
    expect(withMap.upper.at(-1)?.slots).toHaveLength(0);
    const displayed = [...withMap.wall, ...withMap.upper].flatMap((row) =>
      row.slots.map((slot) => slot.book)
    );
    expect([...displayed, ...withMap.remainder]).toEqual(books);
    expect(
      roomPlan(LAST_STAGE - 1, books, { reserveTravelMap: true }).travelMapShelf
    ).toBeUndefined();
  });

  it('같은 작가의 공개 상세 기록만 한 칸으로 옮기고 기존 책을 중복 배치하지 않는다', () => {
    const detail = {
      author: '윤서림',
      cover: null,
      rating: null,
      lifeBook: false,
      review: '한 줄 감상',
      completedOn: '2026-12-03',
    };
    const books = [
      book(0),
      book(1, { detail }),
      book(2),
      book(3, { detail }),
      book(4, { detail: null }),
      book(5, { detail: { ...detail, author: ' 윤서림 ' } }),
    ];
    const authorCollection = authorCollectionFor(books);
    expect(authorCollection?.books.map(({ id }) => id)).toEqual([
      'b1',
      'b3',
      'b5',
    ]);
    expect(authorCollectionFor(books.slice(0, 5))).toBeUndefined();
    const plan = roomPlan(4, books, { pack: true, authorCollection });
    const shelf = plan.wall.find(
      ({ label }) => label === plan.authorShelf?.frame.label
    );
    expect(shelf?.slots.map(({ book }) => book.id)).toEqual(['b1', 'b3', 'b5']);
    const placedBooks = [...plan.wall, ...plan.upper].flatMap(({ slots }) =>
      slots.map(({ book }) => book.id)
    );
    expect(
      [...placedBooks, ...plan.remainder.map(({ id }) => id)].sort()
    ).toEqual(books.map(({ id }) => id).sort());
  });

  it('북엔드를 꽂는 칸은 책을 가운데에 맞추고 양쪽에 받침 너비를 남긴다', () => {
    const books = many(13, { w: 32 });
    const plan = roomPlan(4, books, { pack: true, showBookends: true });
    const shelf = plan.wall.find(
      (row) => row.label === plan.bookendShelf?.label
    );
    expect(shelf).toBeDefined();
    expect(plan.bookendShelf!.left - shelf!.l).toBeGreaterThanOrEqual(10);
    expect(shelf!.r - plan.bookendShelf!.right).toBeGreaterThanOrEqual(10);
    expect(shelf!.slots[0].x).toBe(plan.bookendShelf!.left);
    expect(
      plan.wall.flatMap((row) => row.slots.map(({ book }) => book))
    ).toEqual(books);
  });
});

describe('양옆 확장', () => {
  const samples = many(169, { demo: true }).map((b) => ({
    ...b,
    id: `demo-${b.id}`,
  }));

  it('실제 책이 적으면 추가 칸(창 위·양옆)은 예시 책으로만 채운다', () => {
    const plan = widePlan(many(5), samples, true);
    expect(placed(plan.center.wall)).toBe(5);
    const top = plan.center.upper.flatMap((row) => row.slots);
    expect(top.length).toBeGreaterThan(0);
    expect(top.every((slot) => slot.book.demo)).toBe(true);
    expect(plan.wings.left).toHaveLength(WING_CAPACITY);
    expect(plan.wings.left.every((b) => b.demo)).toBe(true);
    expect(plan.overflow).toBe(0);
  });

  it('예시 책 채우기를 끄면 추가 칸은 비어 있다', () => {
    const plan = widePlan(many(5), samples, false);
    expect(placed(plan.center.upper)).toBe(0);
    expect(plan.wings.left).toHaveLength(0);
    expect(plan.wings.right).toHaveLength(0);
  });

  it('세계지도 칸은 예시 책이 켜져도 비워 두고 실제 책은 확장 칸으로 넘긴다', () => {
    const sparse = widePlan(many(5), samples, true, { reserveTravelMap: true });
    expect(sparse.center.upper.at(-1)?.slots).toHaveLength(0);
    expect(placed(sparse.center.upper)).toBeGreaterThan(0);

    const real = many(300, { w: 24 });
    const wide = widePlan(real, [], false, { reserveTravelMap: true });
    const ownCenter = [...wide.center.wall, ...wide.center.upper].flatMap(
      (row) => row.slots.map((slot) => slot.book)
    );
    expect(wide.wings.left.length).toBeGreaterThan(0);
    expect([...ownCenter, ...wide.wings.left, ...wide.wings.right]).toEqual(
      real
    );
    expect(wide.overflow).toBe(0);
  });

  it('실제 책이 넘치면 가운데 벽장 → 창 위 → 왼쪽 → 오른쪽 순으로 이어 꽂고 빈자리만 예시 책', () => {
    const wall = placed(roomPlan(LAST_STAGE, many(2000), { pack: true }).wall);
    const real = many(wall + 60 + 10);
    const plan = widePlan(real, samples, true);
    expect(placed(plan.center.wall)).toBe(wall);
    const topReal = plan.center.upper
      .flatMap((row) => row.slots)
      .filter((slot) => !slot.book.demo);
    expect(topReal.length).toBeGreaterThan(0);
    const leftReal = plan.wings.left.filter((b) => !b.demo);
    expect(topReal.length + leftReal.length).toBe(70);
    expect(plan.wings.left).toHaveLength(WING_CAPACITY);
  });

  it('자리를 넘는 실제 책은 권수만 알린다(1,000권 배치는 후속)', () => {
    const plan = widePlan(many(1000), samples, true);
    expect(plan.overflow).toBeGreaterThan(0);
    expect(plan.wings.left.every((b) => !b.demo)).toBe(true);
  });

  it('양옆으로 처음 확장되면 6단에 최근 책은 가운데, 오래된 책은 왼쪽에 놓는다', () => {
    const seed = expandedGrowthPlan(many(300), blueBookcase);
    const frames = [...seed.plan.wall, ...seed.plan.upper];
    const capacity = placed(allocate(frames, many(600), 'pack').rows);
    const books = many(capacity + 6);
    const { plan, expanded, overflow } = planWideRoom(books, blueBookcase);
    expect(plan.stage.name).toBe('6단 확장 책장');
    expect(expanded.wings.left).toHaveLength(6);
    expect(expanded.wings.right).toHaveLength(6);
    expect(expanded.top).toEqual([]);
    expect(overflow).toBe(0);
    expect(
      [...plan.wall, ...plan.upper].flatMap(({ slots }) =>
        slots.map(({ book }) => book)
      )
    ).toEqual(books.slice(6));
    expect(expanded.wings.left.flatMap(({ slots }) => slots.map(({ book }) => book)))
      .toEqual(books.slice(0, 6));
  });

  it.each([25, 45])(
    '책등이 %imm일 때 오른쪽 6단까지 책을 꽂은 뒤 7단을 연다',
    (width) => {
      const books = many(800, { w: width });
      const options = { reserveDeskCalendar: true };
      const seed = expandedGrowthPlan(books.slice(0, 100), blueBookcase, options);
      const center = allocate([...seed.plan.wall, ...seed.plan.upper], books, 'pack', seed.plan.deskCalendar);
      const left = allocate(seed.expanded.wings.left, center.remainder, 'pack');
      const right = allocate(seed.expanded.wings.right, left.remainder, 'pack');
      const fullCount = books.length - right.remainder.length;

      const full = planWideRoom(books.slice(0, fullCount), blueBookcase, options);
      expect(full.expanded.top).toEqual([]);
      expect(full.plan.stage.name).toBe('6단 확장 책장');
      expect(full.expanded.wings.right.flatMap(({ slots }) => slots.map(({ book }) => book)))
        .toEqual(books.slice(placed(left.rows), placed(left.rows) + placed(right.rows)));

      const next = planWideRoom(books.slice(0, fullCount + 1), blueBookcase, options);
      expect(next.plan.stage.name).toBe('7단 확장 책장');
      expect(next.expanded.top).toHaveLength(5);
      expect(next.overflow).toBe(0);
      expect(next.plan.deskCalendar?.shelfLabel).toBe('왼쪽 1단');
    }
  );

  it('인생책 표지가 많은 169권 서재에서 성향·독서 소품과 달력 자리를 먼저 확보한다', () => {
    const books = many(169).map((item, index) =>
      index % 3 === 0 ? { ...item, kind: 'cover' as const, w: 135 } : item
    );
    const reserveProps = shelfPropReservations(
      ['candle', 'flowers', 'hourglass', 'trophy', 'science-globe', 'plants-pot'],
      'history',
      true
    );
    const { plan, expanded, overflow } = planWideRoom(books, blueBookcase, {
      reserveDeskCalendar: true,
      reserveTravelMap: true,
      reserveProps,
    });

    const center = [...plan.wall, ...plan.upper];
    const decorated = center.filter(({ props }) => props?.length);
    expect(decorated.flatMap(({ props }) => props?.map(({ id }) => id)).sort())
      .toEqual(reserveProps.map(({ id }) => id).sort());
    expect(decorated.length).toBeGreaterThanOrEqual(6);
    expect(decorated.every(({ label, slots, bookRight }) =>
      label !== plan.deskCalendar?.shelfLabel &&
      slots.every(({ x, w }) => x + w <= bookRight!)
    )).toBe(true);
    expect(overflow).toBe(0);
    const slots = [...center, ...expanded.wings.left, ...expanded.wings.right]
      .flatMap(({ slots }) => slots);
    expect(new Set(slots.map(({ book }) => book.id)).size).toBe(169);
    expect(slots.filter(({ book }) => book.kind === 'cover')).toHaveLength(57);
  });

  it('6단과 맨 위 5칸으로 확장해도 최근 책은 가운데에 두고 500권을 다 꽂는다', () => {
    const books = many(500, { demo: true }).map((item, index) =>
      index % 13 === 0
        ? { ...item, kind: 'cover' as const, w: 128 }
        : { ...item, w: 14 + ((index * 13) % 22) }
    );
    const { plan, expanded, overflow } = expandedGrowthPlan(
      books,
      blueBookcase
    );
    const center = [...plan.wall, ...plan.upper].flatMap(({ slots }) =>
      slots.map(({ book }) => book.id)
    );
    const extensions = [
      ...expanded.wings.left,
      ...expanded.wings.right,
      ...expanded.top.map(({ row }) => row),
    ].flatMap(({ slots }) => slots.map(({ book }) => book.id));

    expect(expanded.wings.left).toHaveLength(6);
    expect(expanded.wings.right).toHaveLength(6);
    expect(expanded.top).toHaveLength(5);
    expect(overflow).toBe(0);
    expect([...extensions, ...center]).toEqual(books.map(({ id }) => id));
  });

  it('최근 500권이 전부 표지여도 책은 다 꽂고 최근 인생책의 앞표지를 남긴다', () => {
    const books = many(523, {
      kind: 'cover',
      w: 140,
      spine: { w: 20, art: null },
    }).map((item, index) => ({
      ...item,
      detail: {
        author: null,
        cover: null,
        rating: 5,
        lifeBook: index >= 500,
        review: null,
        completedOn: null,
      },
    }));
    const shown = recentShelfBooks(books);
    const { plan, expanded, overflow } = planWideRoom(shown, blueBookcase);
    const center = [...plan.wall, ...plan.upper].flatMap(({ slots }) => slots);
    const extensions = [
      ...expanded!.wings.left,
      ...expanded!.wings.right,
      ...expanded!.top.map(({ row }) => row),
    ].flatMap(({ slots }) => slots);
    expect(overflow).toBe(0);
    expect(new Set([...extensions, ...center].map(({ book }) => book.id))).toEqual(
      new Set(books.slice(23).map(({ id }) => id))
    );
    expect(extensions[0].book.kind).toBe('spine');
    const featured = plan.upper.find(({ label }) => label === plan.lifeBookShelf?.label);
    expect(featured?.slots.length).toBeGreaterThan(0);
    expect(featured?.slots.every(({ book }) => book.detail?.lifeBook && book.kind === 'cover')).toBe(true);
  });

  it('책등이 모두 두꺼워도 최근 500권을 꽂을 수 있다', () => {
    const books = many(500, { w: 60 });
    const { plan, expanded, overflow } = planWideRoom(books, blueBookcase);
    const slots = [
      ...plan.wall,
      ...plan.upper,
      ...expanded!.wings.left,
      ...expanded!.wings.right,
      ...expanded!.top.map(({ row }) => row),
    ].flatMap(({ slots }) => slots);
    expect(overflow).toBe(0);
    expect(slots).toHaveLength(500);
    expect(books[0].w).toBe(60);
  });
});

describe('cycleBooks', () => {
  it('끝에 닿으면 처음부터 돌려 쓴다', () => {
    expect(cycleBooks(many(3), 2, 4).map((b) => b.id)).toEqual([
      'b2',
      'b0',
      'b1',
      'b2',
    ]);
    expect(cycleBooks([], 0, 3)).toEqual([]);
  });

  it('단계마다 선반 칸 수를 센다(결산의 "N단")', () => {
    expect(ROOM_STAGES.map((_, index) => shelfCount(index + 1))).toEqual([
      1, 2, 2, 4, 6, 8, 11,
    ]);
  });
});

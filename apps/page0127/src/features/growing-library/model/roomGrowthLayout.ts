import {
  MAIN_CATEGORIES,
  type MainCategory,
  mapToMainCategory,
} from '@/shared/lib/categoryMapper';

import {
  allocate,
  type AllocateMode,
  CABINET_SHELVES,
  LAST_STAGE,
  planRoomSections,
  type RoomPlan,
  roomPlan,
  type RoomPlanOptions,
  SHELF_UNIT,
  type ShelfAccent,
  type ShelfBook,
  type ShelfCategoryDivider,
  type ShelfCategoryDividers,
  type ShelfFrame,
  type ShelfPropReservation,
  type ShelfRow,
  type Side,
  stageForBooks,
  TOP_SHELF_CROPS,
  UPPER_SHELVES,
  wingFrames,
} from './shelfLayout';
import { isTaste } from './tasteProps';

import type { blueBookcase } from '../config/walnutBookcase';

type BookcaseArt = typeof blueBookcase;
export const ROOM_SHELF_LIMIT = 500;
export const DESK_STACK_MAX = 5;
export const FLOOR_STACK_MAX = 100;
export const WING_OFFSETS: Record<Side, number> = { left: -130, right: 128 };

/** 서버에서 먼저 완독한 순서로 정렬한 목록의 마지막 500권만 꽂는다. */
export const recentShelfBooks = <T>(books: T[]) =>
  books.length > ROOM_SHELF_LIMIT ? books.slice(-ROOM_SHELF_LIMIT) : books;

// 가린 책은 시리즈에 속한 위치를 드러내지 않고 마지막에 완독순으로 둔다.
export const orderShelfBooksBySeries = (books: readonly ShelfBook[]) => {
  const rank = (book: ShelfBook) =>
    book.is_masked ? Number.MAX_SAFE_INTEGER : (book.seriesRank ?? Number.MAX_SAFE_INTEGER);
  return [...books].sort((a, b) => rank(a) - rank(b));
};

export const groupShelfBooksByCategory = (books: readonly ShelfBook[]) => {
  const groups = new Map<MainCategory, ShelfBook[]>();
  for (const book of books) {
    const category = mapToMainCategory(book.category ?? null);
    const group = groups.get(category) ?? [];
    group.push(book);
    groups.set(category, group);
  }
  const dividers = new Map<string, ShelfCategoryDivider>();
  const ordered = MAIN_CATEGORIES.flatMap((label) => {
    const group = groups.get(label) ?? [];
    const divider = { label, count: group.length };
    if (group[0]) dividers.set(group[0].id, divider);
    return group;
  });
  return { books: ordered, dividers };
};

export const placeWingBooks = (
  side: Side,
  books: ShelfBook[],
  art: BookcaseArt,
  mode: AllocateMode = 'pack',
  categoryDividers?: ShelfCategoryDividers
) => {
  const { x, w } = art.cabinets[side].rows.at(-1)!;
  return allocate(wingFrames(side, { x, w }), books, mode, undefined, categoryDividers);
};
type UpperExtension = {
  crop: { x: number; w: number };
  x: number;
  y: number;
  w: number;
  h: number;
  row: ShelfRow;
};

export type BookcaseExpansion = {
  art: BookcaseArt;
  wings: Record<Side, ShelfRow[]>;
  top: UpperExtension[];
};

const compactCabinet = (side: Side, art: BookcaseArt) => {
  const original = art.cabinets[side];
  const bottom = original.rows[0].y + original.rows[0].h;
  const height = (bottom - original.rows[3].y) / 5;
  const sections = [0, 1, 2, 1, 3].map((source, index) => {
    const part = original.rows[source];
    const frame = CABINET_SHELVES[side][source];
    const y = bottom - (index + 1) * height;
    const atHeight = (position: number) =>
      y + ((position - part.y) * height) / part.h;
    return {
      part: { ...part, y, h: height },
      frame: {
        ...frame,
        t: atHeight(frame.t),
        b: atHeight(frame.b),
        label: `${side === 'left' ? '왼쪽' : '오른쪽'} ${index + 1}단`,
      },
    };
  });
  return {
    art: { ...original, rows: sections.map(({ part }) => part) },
    frames: sections.map(({ frame }) => frame),
  };
};

const upperExtension = (
  art: BookcaseArt,
  books: ShelfBook[],
  categoryDividers?: ShelfCategoryDividers,
  accents?: RoomPlanOptions['accents']
) => {
  const top = art.upper;
  const height = 66;
  const y = top.y - height;
  const columns = [
    { x: -65, w: 130, source: 0 },
    { x: 65, w: 132, source: 0 },
    { x: 197, w: 148, source: 1 },
    { x: 345, w: 128, source: 2 },
    { x: 473, w: 128, source: 2 },
  ].map((column) => ({ ...column, crop: TOP_SHELF_CROPS[column.source] }));
  const frames = columns.map(({ x, w, source, crop }, i): ShelfFrame => {
    const frame = UPPER_SHELVES[source];
    const across = (position: number) => x + ((position - crop.x) * w) / crop.w;
    const down = (position: number) =>
      y + ((position - top.y) * height) / top.h;
    return {
      l: across(frame.l),
      r: across(frame.r),
      t: down(frame.t),
      b: down(frame.b),
      label: `맨 위 ${i + 1}칸`,
    };
  });
  // The top shelf is one board. Share the old column gaps between its neighbors.
  const joined = frames.map((frame, index) => {
    const before = frames[index - 1];
    const after = frames[index + 1];
    return {
      ...frame,
      l: before ? (before.r + frame.l) / 2 : frame.l,
      r: after ? (frame.r + after.l) / 2 : frame.r,
    };
  });
  const { rows, remainder } = allocate(joined, books, 'pack', undefined, categoryDividers, accents);
  return {
    shelves: columns.map(({ x, w, crop }, i) => ({
      x,
      y,
      w,
      h: height,
      crop,
      row: rows[i],
    })),
    remainder,
  };
};

const planLifeBooks = (
  books: ShelfBook[],
  lifeBookIds?: readonly string[]
): ShelfRow => {
  const frame = UPPER_SHELVES[1];
  const maxHeight = (frame.b - frame.t - 15) / SHELF_UNIT;
  const byId = new Map(books.map((book) => [book.id, book]));
  const featured = lifeBookIds
    ? lifeBookIds.flatMap((id) => {
        const book = byId.get(id);
        return book?.detail?.lifeBook ? [book] : [];
      })
    : books.filter(({ detail }) => detail?.lifeBook).slice(-5);
  const covers = featured.map((book): ShelfBook => {
    const height = Math.min(book.h, maxHeight);
    const width = book.kind === 'cover' ? book.w * (height / book.h) : height * 0.66;
    return {
      ...book,
      kind: 'cover',
      art: book.detail?.cover ?? (book.kind === 'cover' ? book.art : null),
      fallbackArt: book.detail?.coverFallback,
      w: width,
      h: height,
    };
  });
  const [row] = allocate([frame], covers, 'pack').rows;
  const first = row.slots[0];
  const last = row.slots.at(-1);
  if (!first || !last) return row;
  const offset = (frame.l + frame.r - first.x - last.x - last.w) / 2;
  return { ...row, slots: row.slots.map((slot) => ({ ...slot, x: slot.x + offset })) };
};

const withoutLifeShelf = (books: ShelfBook[], row: ShelfRow) => {
  const ids = new Set(row.slots.map(({ book }) => book.id));
  return books.filter(({ id }) => !ids.has(id));
};

const addLifeShelf = (plan: RoomPlan, row: ShelfRow): RoomPlan =>
  row.slots.length
    ? { ...plan, upper: [...plan.upper, row].sort((a, b) => a.l - b.l) }
    : plan;

/** 진열 칸은 방의 크기를 키우지 않고 기존 위 선반에 여유가 있을 때 쓴다. */
export const planUnexpandedRoom = (books: ShelfBook[], options: RoomPlanOptions): RoomPlan => {
  const stage = stageForBooks(books, options);
  const ordinary = roomPlan(stage, books, { ...options, pack: true });
  // 분류 표지가 차지할 폭이 부족하면 선반 앞면에 분류 이름을 붙인다.
  if (ordinary.remainder.length && options.categoryDividers?.size) {
    const withoutDividers = planUnexpandedRoom(books, { ...options, categoryDividers: undefined });
    if (!withoutDividers.remainder.length) {
      const lifeShelf = withoutDividers.upper.find(({ label }) => label === withoutDividers.lifeBookShelf?.label);
      const labels = lifeShelf
        ? groupShelfBooksByCategory(withoutLifeShelf(books, lifeShelf)).dividers
        : options.categoryDividers;
      const labelRow = (row: ShelfRow): ShelfRow => ({
        ...row,
        slots: row.slots.map((slot) => {
          const categoryLabel = labels.get(slot.book.id);
          return categoryLabel ? { ...slot, categoryLabel } : slot;
        }),
      });
      return {
        ...withoutDividers,
        wall: withoutDividers.wall.map(labelRow),
        upper: withoutDividers.upper.map(labelRow),
      };
    }
  }
  const [firstShelf] = ordinary.wall;
  const firstBook = firstShelf?.slots[0];
  if (stage === 1 && books.length === 1 && firstBook && !firstBook.categoryDivider) {
    return {
      ...ordinary,
      wall: [{
        ...firstShelf,
        slots: [{ ...firstBook, x: (firstShelf.l + firstShelf.r - firstBook.w) / 2 }],
      }],
    };
  }
  const lifeBookIds = options.featuredLifeBookIds;
  if (!ordinary.stage.upper || ordinary.remainder.length || !lifeBookIds?.length) {
    return ordinary;
  }
  const lifeRow = planLifeBooks(books, lifeBookIds);
  if (!lifeRow.slots.length) return ordinary;
  const regularBooks = withoutLifeShelf(books, lifeRow);
  const withLifeBooks = roomPlan(stage, regularBooks, {
    ...options,
    pack: true,
    reserveLifeBookShelf: true,
    categoryDividers: options.categoryDividers
      ? groupShelfBooksByCategory(regularBooks).dividers
      : undefined,
  });
  return withLifeBooks.remainder.length ? ordinary : addLifeShelf(withLifeBooks, lifeRow);
};

// 획득한 책과 소품을 한 칸으로 묶어 줄바꿈도 같이 한다. 같은 책의 두 번째
// 보상이나 별도 진열이 필요한 석고상 세트는 남은 칸과 윗판을 이용한다.
const withEarnedAccents = <T>(
  tastes: readonly ShelfPropReservation[],
  base: T,
  arrange: (accents: ReadonlyMap<string, ShelfAccent>) => T,
  fits: (candidate: T) => boolean
) => {
  const accents = new Map<string, ShelfAccent>();
  for (const { id, earnedBookId, height, width } of tastes) {
    if (!earnedBookId || !isTaste(id) || id === 'plaster-bust' || accents.has(earnedBookId)) continue;
    accents.set(earnedBookId, { id, height, width });
  }
  // 책을 줄이거나 단을 늘리는 대신 늦게 획득한 소품부터 다른 자리를 찾는다.
  const keys = [...accents.keys()];
  while (keys.length) {
    const candidate = arrange(accents);
    if (fits(candidate)) return candidate;
    accents.delete(keys.pop()!);
  }
  return base;
};

// 이미 해당 책 옆에 자리를 확보한 소품은 별도 공간을 예약하지 않는다.
const accentOptions = (options: RoomPlanOptions, accents: ReadonlyMap<string, ShelfAccent>) => {
  const placed = new Set<string>(Array.from(accents.values(), (item) => item.id));
  return { ...options, accents, reserveProps: options.reserveProps?.filter(({ id }) => !placed.has(id)) };
};

export const planRoomWithShelfTastes = (
  books: ShelfBook[],
  options: RoomPlanOptions,
  tastes: readonly ShelfPropReservation[]
): RoomPlan => {
  const base = planUnexpandedRoom(books, options);
  if (base.remainder.length || !tastes.length) return base;
  if (tastes.some(({ earnedBookId }) => earnedBookId)) {
    return withEarnedAccents(tastes, base,
      (accents) => planUnexpandedRoom(books, accentOptions(options, accents)),
      (candidate) => !candidate.remainder.length && candidate.stage === base.stage &&
        candidate.lifeBookShelf?.label === base.lifeBookShelf?.label
    );
  }
  if (base.stage.ledges) return base;

  const dividerCount = (plan: RoomPlan) => [...plan.wall, ...plan.upper].reduce(
    (total, { slots }) => total + slots.filter(({ categoryDivider }) => categoryDivider).length, 0
  );
  const baseDividers = options.categoryDividers ? dividerCount(base) : 0;
  const reserveProps = [...(options.reserveProps ?? [])];
  let plan = base;
  for (const taste of tastes) {
    const candidate = planUnexpandedRoom(books, { ...options, reserveProps: [...reserveProps, taste] });
    const holdsTaste = [...candidate.wall, ...candidate.upper].some(
      ({ props }) => props?.some(({ id }) => id === taste.id)
    );
    if (
      candidate.stage !== base.stage || candidate.remainder.length || !holdsTaste ||
      candidate.lifeBookShelf?.label !== base.lifeBookShelf?.label ||
      (baseDividers && dividerCount(candidate) < baseDividers)
    ) continue;
    plan = candidate;
    reserveProps.push(taste);
  }
  return plan;
};

/** 창 양쪽과 확장부를 한 단씩 채우고, 여섯 단이 다 찬 뒤 맨 위를 연다. */
export const expandedGrowthPlan = (
  books: ShelfBook[],
  original: BookcaseArt,
  options: RoomPlanOptions = {}
) => {
  const left = compactCabinet('left', original);
  const right = compactCabinet('right', original);
  const art = { ...original, cabinets: { left: left.art, right: right.art } };
  // 높이가 낮아진 칸에 들어가는 큰 판형만 폭과 높이를 같이 줄인다.
  const frameHeight = Math.min(
    ...[...left.frames, ...right.frames].map(({ t, b }) => b - t)
  );
  const maxHeight = (frameHeight - 1.1) / SHELF_UNIT;
  const fitted = books.map((book) =>
    book.h > maxHeight
      ? { ...book, h: maxHeight, w: book.w * (maxHeight / book.h) }
      : book
  );
  const lifeRow = planLifeBooks(fitted, options.featuredLifeBookIds);
  const regularBooks = withoutLifeShelf(fitted, lifeRow);
  const categoryDividers = lifeRow.slots.length && options.categoryDividers
    ? groupShelfBooksByCategory(regularBooks).dividers
    : options.categoryDividers;
  const outerFrames = (side: Side, lower: ShelfFrame[]) => {
    const { x, w } = original.cabinets[side].rows[3];
    const top = wingFrames(side, { x, w }).at(-1)!;
    const innerTop = UPPER_SHELVES[side === 'left' ? 0 : 2];
    const offset = WING_OFFSETS[side];
    const extendTo = (outer: ShelfFrame, inner: ShelfFrame): ShelfFrame =>
      side === 'left'
        ? { ...outer, r: Math.max(outer.r, inner.l - offset) }
        : { ...outer, l: Math.min(outer.l, inner.r - offset) };
    // The painted boards continue through the join. Use the gap in the packing pass.
    const joined = lower.map((frame) => extendTo(frame, frame));
    joined.push(extendTo(top, innerTop));
    // 안쪽 칸과 높이가 같아도 달력·액자·소품 예약은 공유하지 않는다.
    return joined.map((frame, index) => ({ ...frame, label: `${side === 'left' ? '왼쪽' : '오른쪽'} 확장 ${index + 1}단` }));
  };
  const { plan: center, wings } = planRoomSections(LAST_STAGE, regularBooks, {
    ...options,
    pack: true,
    cabinetShelves: { left: left.frames, right: right.frames },
    reserveLifeBookShelf: lifeRow.slots.length > 0,
    categoryDividers,
  }, {
    left: outerFrames('left', left.frames),
    right: outerFrames('right', right.frames),
  });
  const extension = center.remainder.length
    ? upperExtension(art, center.remainder, categoryDividers, options.accents)
    : undefined;
  const remainder = extension?.remainder ?? center.remainder;

  const plan: RoomPlan = {
    ...addLifeShelf(center, lifeRow),
    stage: {
      ...center.stage,
      left: 5,
      right: 5,
      name: extension ? '7단 확장 책장' : '6단 확장 책장',
    },
    remainder,
  };
  const expanded: BookcaseExpansion = {
    art,
    wings,
    top: extension?.shelves ?? [],
  };
  return { plan, expanded, overflow: remainder.length };
};

const leastAdjustment = <T extends { overflow: number }>(
  maximum: number,
  arrange: (adjustment: number) => T
): T => {
  let min = 1;
  let max = maximum;
  let result = arrange(max);
  if (result.overflow) return result;
  while (min < max) {
    const middle = Math.floor((min + max) / 2);
    const candidate = arrange(middle);
    if (candidate.overflow) min = middle + 1;
    else {
      max = middle;
      result = candidate;
    }
  }
  return result;
};

export const planWideRoom = (
  books: ShelfBook[],
  art: BookcaseArt,
  options: RoomPlanOptions = {},
  tastes: readonly ShelfPropReservation[] = []
) => {
  // 양옆을 처음 열 때는 6단, 여섯 단이 다 차면 맨 위를 한 단 더 연다.
  const arrange = (volumes: ShelfBook[]) => expandedGrowthPlan(volumes, art, options);
  const expanded = arrange(books);
  if (!expanded.overflow) {
    return withEarnedAccents(tastes, expanded,
      (accents) => expandedGrowthPlan(books, art, accentOptions(options, accents)),
      (candidate) => !candidate.overflow && candidate.expanded.top.length === expanded.expanded.top.length
    );
  }

  // 평점으로 세운 표지부터 책등으로 돌린다. 인생책 중에서는 최근 완독한 표지를 남긴다.
  const covers = books
    .filter(({ kind }) => kind === 'cover')
    .sort(
      (a, b) =>
        Number(Boolean(a.detail?.lifeBook)) -
        Number(Boolean(b.detail?.lifeBook))
    );
  const coverOrder = new Map(covers.map(({ id }, index) => [id, index]));
  const asSpines = (count: number) =>
    books.map((book): ShelfBook =>
      (coverOrder.get(book.id) ?? Infinity) < count
        ? {
            ...book,
            kind: 'spine',
            ...(book.spine ?? { w: 20, art: null, fallbackArt: null }),
          }
        : book
    );
  if (covers.length) {
    const compact = leastAdjustment(covers.length, (count) =>
      arrange(asSpines(count))
    );
    if (!compact.overflow) return compact;
  }

  // 더 들어갈 자리가 없으면 모든 책을 같은 배율로 축소해 상대 높이와 두께를 유지한다.
  const spines = asSpines(covers.length);
  const maxWidth = spines.reduce((max, book) => Math.max(max, book.w), 16);
  const minScale = 16 / maxWidth;
  return leastAdjustment(100, (step) => {
    const scale = 1 - (1 - minScale) * step / 100;
    return arrange(spines.map((book) => ({
      ...book, w: book.w * scale, h: book.h * scale,
    })));
  });
};

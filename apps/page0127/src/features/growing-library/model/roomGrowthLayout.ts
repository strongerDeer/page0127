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
  type RoomPlan,
  roomPlan,
  type RoomPlanOptions,
  SHELF_UNIT,
  type ShelfBook,
  type ShelfCategoryDivider,
  type ShelfCategoryDividers,
  type ShelfFrame,
  type ShelfRow,
  type Side,
  stageForBooks,
  TOP_SHELF_CROPS,
  UPPER_SHELVES,
  wingFrames,
} from './shelfLayout';

import type { blueBookcase } from '../config/walnutBookcase';

type BookcaseArt = typeof blueBookcase;
export const ROOM_SHELF_LIMIT = 500;
export const DESK_STACK_MAX = 5;
export const FLOOR_STACK_MAX = 8;
export const WING_OFFSETS: Record<Side, number> = { left: -130, right: 128 };
export const EXPANDED_PROFILE_CD = { x: 10, size: 34, aboveFloor: 45, cable: 11 } as const;

const reserveProfileCdSpace = (frame: ShelfFrame, offset = 0): ShelfFrame => ({
  ...frame,
  bookGap: {
    l: EXPANDED_PROFILE_CD.x - 5 - offset,
    r: EXPANDED_PROFILE_CD.x + EXPANDED_PROFILE_CD.size + 5 - offset,
  },
});

/** 서버에서 먼저 완독한 순서로 정렬한 목록의 마지막 500권만 꽂는다. */
export const recentShelfBooks = <T>(books: T[]) =>
  books.length > ROOM_SHELF_LIMIT ? books.slice(-ROOM_SHELF_LIMIT) : books;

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
  categoryDividers?: ShelfCategoryDividers,
  reserveProfileCd = false
) => {
  const { x, w } = art.cabinets[side].rows.at(-1)!;
  const frames = wingFrames(side, { x, w });
  if (reserveProfileCd && side === 'left') {
    frames[frames.length - 1] = reserveProfileCdSpace(frames.at(-1)!, WING_OFFSETS.left);
  }
  return allocate(frames, books, mode, undefined, categoryDividers);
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
  reserveProfileCd = false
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
  if (reserveProfileCd) frames[0] = reserveProfileCdSpace(frames[0]);
  const { rows, remainder } = allocate(frames, books, 'pack', undefined, categoryDividers);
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

/** 완독순에서는 최근 완독을 가운데에 두고, 카테고리순은 앞에서부터 채운다. */
const planCenter = (
  books: ShelfBook[],
  options: RoomPlanOptions
): RoomPlan => {
  const arrange = (start: number) =>
    roomPlan(LAST_STAGE, books.slice(start), { ...options, pack: true });
  const allBooks = arrange(0);
  if (!allBooks.remainder.length || options.centerOrder === 'start') return allBooks;

  let start = 1;
  let end = books.length;
  while (start < end) {
    const middle = Math.floor((start + end) / 2);
    if (arrange(middle).remainder.length) start = middle + 1;
    else end = middle;
  }
  return { ...arrange(start), remainder: books.slice(0, start) };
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
export const planUnexpandedRoom = (books: ShelfBook[], options: RoomPlanOptions) => {
  const stage = stageForBooks(books, options);
  const ordinary = roomPlan(stage, books, { ...options, pack: true });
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

/** 같은 창과 책장 외곽을 두고 오래된 책을 양옆과 맨 위에 이어서 꽂는다. */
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
  const center = planCenter(regularBooks, {
    ...options,
    cabinetShelves: { left: left.frames, right: right.frames },
    reserveLifeBookShelf: lifeRow.slots.length > 0,
    categoryDividers,
  });
  const packWing = (
    side: Side,
    lower: ShelfFrame[],
    remaining: ShelfBook[],
    reserveCd = false
  ) => {
    const { x, w } = original.cabinets[side].rows[3];
    const top = wingFrames(side, { x, w }).at(-1)!;
    return allocate(
      [...lower, reserveCd ? reserveProfileCdSpace(top, WING_OFFSETS[side]) : top],
      remaining,
      'pack',
      undefined,
      categoryDividers
    );
  };
  let leftWing = packWing('left', left.frames, center.remainder, options.reserveProfileCd);
  let rightWing = packWing('right', right.frames, leftWing.remainder);
  let extension: ReturnType<typeof upperExtension> | undefined;

  if (rightWing.remainder.length) {
    if (options.reserveProfileCd) {
      // Moving the CD upstairs frees its previous spot for books.
      leftWing = packWing('left', left.frames, center.remainder);
      rightWing = packWing('right', right.frames, leftWing.remainder);
    }
    extension = upperExtension(art, rightWing.remainder, categoryDividers, options.reserveProfileCd);
  }
  const remainder = extension?.remainder ?? rightWing.remainder;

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
    wings: { left: leftWing.rows, right: rightWing.rows },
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
  options: RoomPlanOptions = {}
) => {
  // 양옆을 처음 열 때는 6단, 오른쪽도 다 차면 맨 위를 한 단 더 연다.
  const arrange = (volumes: ShelfBook[]) => expandedGrowthPlan(volumes, art, options);
  const expanded = arrange(books);
  if (!expanded.overflow) return expanded;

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

  // 두꺼운 책만으로 채운 서재에서는 책등 너비의 상한을 필요한 만큼만 낮춘다.
  const spines = asSpines(covers.length);
  return leastAdjustment(44, (reduction) =>
    arrange(
      spines.map((book) =>
        book.w > 60 - reduction ? { ...book, w: 60 - reduction } : book
      )
    )
  );
};

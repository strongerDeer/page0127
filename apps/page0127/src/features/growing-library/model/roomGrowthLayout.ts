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
  type ShelfFrame,
  type ShelfRow,
  type Side,
  TOP_SHELF_CROPS,
  UPPER_SHELVES,
  wingFrames,
} from './shelfLayout';

import type { blueBookcase } from '../config/walnutBookcase';

type BookcaseArt = typeof blueBookcase;
export const ROOM_SHELF_LIMIT = 500;
export const DESK_STACK_MAX = 5;
export const FLOOR_STACK_MAX = 8;

/** 서버에서 먼저 완독한 순서로 정렬한 목록의 마지막 500권만 꽂는다. */
export const recentShelfBooks = <T>(books: T[]) =>
  books.length > ROOM_SHELF_LIMIT ? books.slice(-ROOM_SHELF_LIMIT) : books;

export const placeWingBooks = (
  side: Side,
  books: ShelfBook[],
  art: BookcaseArt,
  mode: AllocateMode = 'pack'
) => {
  const { x, w } = art.cabinets[side].rows.at(-1)!;
  return allocate(wingFrames(side, { x, w }), books, mode);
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

const upperExtension = (art: BookcaseArt, books: ShelfBook[]) => {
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
  const { rows, remainder } = allocate(frames, books, 'pack');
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

/** 가운데에 들어가는 최신 완독 묶음을 고르고, 오래된 책은 확장 칸으로 보낸다. */
const planRecentCenter = (
  books: ShelfBook[],
  options: RoomPlanOptions
): RoomPlan => {
  const arrange = (start: number) =>
    roomPlan(LAST_STAGE, books.slice(start), { ...options, pack: true });
  const allBooks = arrange(0);
  if (!allBooks.remainder.length) return allBooks;

  let start = 1;
  let end = books.length;
  while (start < end) {
    const middle = Math.floor((start + end) / 2);
    if (arrange(middle).remainder.length) start = middle + 1;
    else end = middle;
  }
  return { ...arrange(start), remainder: books.slice(0, start) };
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
  const lifeFrame = UPPER_SHELVES[1];
  const lifeHeight = (lifeFrame.b - lifeFrame.t - 15) / SHELF_UNIT;
  const featured = fitted.filter((book) => book.detail?.lifeBook)
    .slice(-5)
    .map((book): ShelfBook => {
      const height = Math.min(book.h, lifeHeight);
      const cover = book.detail?.cover;
      const width = book.kind === 'cover' ? book.w * (height / book.h) : height * 0.66;
      return {
        ...book,
        kind: 'cover',
        art: cover ?? (book.kind === 'cover' ? book.art : null),
        fallbackArt: book.detail?.coverFallback,
        w: width,
        h: height,
      };
    });
  const [lifeRow] = allocate([lifeFrame], featured, 'pack').rows;
  const ids = new Set(lifeRow.slots.map(({ book }) => book.id));
  const firstLife = lifeRow.slots[0];
  const lastLife = lifeRow.slots.at(-1);
  if (firstLife && lastLife) {
    const offset = (lifeFrame.l + lifeFrame.r - firstLife.x - lastLife.x - lastLife.w) / 2;
    lifeRow.slots = lifeRow.slots.map((slot) => ({ ...slot, x: slot.x + offset }));
  }
  const center = planRecentCenter(fitted.filter(({ id }) => !ids.has(id)), {
    ...options,
    cabinetShelves: { left: left.frames, right: right.frames },
    reserveLifeBookShelf: ids.size > 0,
  });
  const packWing = (
    side: Side,
    lower: ShelfFrame[],
    remaining: ShelfBook[]
  ) => {
    const { x, w } = original.cabinets[side].rows[3];
    const top = wingFrames(side, { x, w }).at(-1)!;
    return allocate([...lower, top], remaining, 'pack');
  };
  const leftWing = packWing('left', left.frames, center.remainder);
  const rightWing = packWing('right', right.frames, leftWing.remainder);
  const extension = rightWing.remainder.length
    ? upperExtension(art, rightWing.remainder)
    : undefined;
  const remainder = extension?.remainder ?? rightWing.remainder;

  const plan: RoomPlan = {
    ...center,
    upper: ids.size ? [...center.upper, lifeRow].sort((a, b) => a.l - b.l) : center.upper,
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

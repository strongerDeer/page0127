import { DESK_CALENDAR } from './calendar';

import type { TasteId } from './tasteProps';
import type { Binding } from '@/entities/book/model/spinePresentation';

/**
 * 자라는 서재 — 책을 어느 선반 어느 자리에 꽂을지 계산한다.
 *
 * 시안 scene.js 의 roomSizes·allocate·roomPlan 을 순수 함수로 옮겼다.
 * 그림(SVG)과 떼어 둔 이유: "첫 책은 벽 선반 1단", "앞 칸부터 꽉 채운다" 같은 규칙은
 * 화면을 띄우지 않고 테스트로 지켜야 해서다. 그리는 쪽(ui/LibraryScene)은 결과 좌표만 받는다.
 *
 * 좌표 단위는 540 × 960 장면 좌표다. 책 크기는 mm 로 들고 있다가 SHELF_UNIT 을 곱해 장면 좌표로 바꾼다.
 */

/** 선반에 꽂을 책 한 권 — 실제 책·가린 책·데모 책이 모두 이 모양이 된다 */
export type ShelfBook = {
  id: string;
  title: string;
  /** spine = 책등이 보이게 꽂음, cover = 표지가 보이게 세움(데모 책 일부) */
  kind: 'spine' | 'cover';
  /** 가로(책등 두께 또는 표지 폭), mm */
  w: number;
  /** 세로(책 높이), mm */
  h: number;
  /** 그림이 늦게 오거나 없을 때 보이는 바탕색 */
  color: string;
  /** 책등·표지 그림. 없으면 바탕색만 칠한다 */
  art: string | null;
  /** 그림이 깨졌을 때 다시 시도할 주소(YES24 작은 사본 → Storage 사본) */
  fallbackArt?: string | null;
  binding?: Binding;
  pendingCoverColor?: boolean;
  pendingBinding?: boolean;
  /** 표지를 세울 자리가 모자라면 같은 책을 책등으로 꽂는다. */
  spine?: Pick<ShelfBook, 'w' | 'art' | 'fallbackArt' | 'binding' | 'pendingBinding'>;
  /** 데모 책이면 true — 화면에 "예시"로 알린다 */
  demo?: boolean;
  /** 도서 분류 경로(예: 국내도서>소설/시/희곡>한국소설) — 취향 소품을 고른다 */
  category?: string | null;
  /** 일반 서재 시리즈순에서의 위치. 가려진 책에는 없다. */
  seriesRank?: number;
  is_public?: boolean;
  is_masked?: boolean;
  /** 다 읽은 날(YYYY-MM-DD) 또는 해(YYYY) — 1년 돌려보기에서 언제 꽂힐지 */
  completedOn?: string | null;
  /** 책을 눌렀을 때 보여 줄 기록. 가린 비공개 책·데모 책은 없다 */
  detail?: ShelfBookDetail | null;
};

export type ShelfBookDetail = {
  author: string | null;
  cover: string | null;
  coverFallback?: string | null;
  rating: number | null;
  lifeBook: boolean;
  review: string | null;
  completedOn: string | null;
};

export type AuthorCollection = { name: string; books: ShelfBook[] };

export type ShelfFrame = {
  /** 선반 안쪽 왼쪽·위·오른쪽·아래(책이 서는 바닥) */
  l: number;
  t: number;
  r: number;
  b: number;
  label: string;
  /** A prop occupies this horizontal interval within a continuous shelf. */
  bookGap?: { l: number; r: number };
};

export type ShelfCategoryDivider = { label: string; count: number };
export type ShelfCategoryDividers = ReadonlyMap<string, ShelfCategoryDivider>;
export const SHELF_CATEGORY_DIVIDER_SIZE = 22;
export const SHELF_CATEGORY_DIVIDER_GAP = 1.8;
const BOOK_EDGE_CLEARANCE = 0.6;
export const SHELF_JOIN_GAP = 1.2;

export type ShelfAccent = { id: TasteId; width: number; height: number };
export const ACCENT_GAP = 3;
export type ShelfSlot = {
  accent?: ShelfAccent;
  book: ShelfBook;
  categoryDivider?: ShelfCategoryDivider;
  categoryLabel?: ShelfCategoryDivider;
  x: number;
  y: number;
  w: number;
  h: number;
};

export const slotEnd = ({ x, w, accent }: ShelfSlot) =>
  x + w + (accent ? accent.width + 2 * ACCENT_GAP : 0);

export type ShelfPropReservation = {
  id: string;
  width: number;
  height: number;
  earnedBookId?: string;
};

type ReservedShelfProp = ShelfPropReservation & { cx: number };

export type ShelfRow = ShelfFrame & {
  slots: ShelfSlot[];
  props?: ReservedShelfProp[];
  bookRight?: number;
};

export type DeskCalendarPlacement = {
  shelfLabel: string;
  cx: number;
  bottom: number;
  scale: number;
  bookRight: number;
};

export const SHELF_PROFILE_FRAME = { w: 20, h: 26, gap: 3 } as const;

type ShelfProfilePlacement = Pick<DeskCalendarPlacement, 'shelfLabel' | 'cx' | 'bottom' | 'bookRight'>;

const deskCalendarAt = (frame: ShelfFrame): DeskCalendarPlacement => {
  const scale = 1.6;
  const width = DESK_CALENDAR.w * scale;
  return {
    shelfLabel: frame.label,
    cx: frame.r - 3 - width / 2,
    bottom: frame.b,
    scale,
    bookRight: frame.r - 6 - width,
  };
};

/** mm → 장면 좌표. 210mm 책이 38 정도 — 창가 구도에서 선반 한 칸 높이에 맞춘 값이다 */
export const SHELF_UNIT = 0.18;

export type RoomStage = {
  name: string;
  /** 이 단계가 담는 권수 */
  count: number;
  /** 창가 벽 선반 단수(1~2단 단계) */
  ledges?: number;
  /** 왼쪽·오른쪽 책장 단수 */
  left?: number;
  right?: number;
  /** 첫 단계만: 1권부터 count 권까지 권수에 따라 채운다 */
  range?: boolean;
  /** 창 위 3칸까지 연 11칸 벽장 */
  upper?: boolean;
};

/**
 * 성장 단계. 벽 선반 다음에는 좌우 책장이 한 단씩 같이 자라고, 그 뒤에 창 위 3칸이 열린다.
 * 왼쪽 4단 + 오른쪽 4단 + 창 위 3칸 = 11칸.
 */
export const ROOM_STAGES: RoomStage[] = [
  { name: '벽 선반 1단', count: 8, ledges: 1, range: true },
  { name: '벽 선반 2단', count: 16, ledges: 2 },
  { name: '1단 | 1단', count: 48, left: 1, right: 1 },
  { name: '2단 | 2단', count: 100, left: 2, right: 2 },
  { name: '3단 | 3단', count: 136, left: 3, right: 3 },
  { name: '4단 | 4단', count: 169, left: 4, right: 4 },
  { name: '벽장 서재 11칸', count: 169, left: 4, right: 4, upper: true },
];

export const LAST_STAGE = ROOM_STAGES.length;

/** 창가 벽 선반(아래 1단, 위 2단). 표지 두 권과 보통 책등 한 권을 나란히 세울 폭이다. */
export const WALL_LEDGES: ShelfFrame[] = [552, 484].map((b, i) => ({
  l: 99,
  t: b - 53,
  r: 157,
  b,
  label: `벽 선반 ${i + 1}`,
}));

const CABINET_OPENINGS = {
  left: [
    [73, 495, 190, 558],
    [74, 429, 190, 487],
    [75, 363, 190, 420],
    [75, 290, 190, 354],
  ],
  right: [
    [352, 495, 461, 558],
    [352, 429, 461, 487],
    [352, 363, 461, 420],
    [352, 290, 461, 354],
  ],
} as const;

export type Side = 'left' | 'right';

/** 양쪽 책장의 칸(아래 1단부터) */
export const CABINET_SHELVES: Record<Side, ShelfFrame[]> = {
  left: CABINET_OPENINGS.left.map(([l, t, r, b], i) => ({
    l,
    t,
    r,
    b,
    label: `왼쪽 ${i + 1}단`,
  })),
  right: CABINET_OPENINGS.right.map(([l, t, r, b], i) => ({
    l,
    t,
    r,
    b,
    label: `오른쪽 ${i + 1}단`,
  })),
};

/** 창 위 3칸 */
export const UPPER_SHELVES: ShelfFrame[] = [
  [76, 192],
  [203, 330],
  [341, 459],
].map(([l, r], i) => ({ l, t: 218, r, b: 274, label: `상단 ${i + 1}칸` }));

/** 벽장 서재에서 여행 지도에 내주는 창 위 오른쪽 칸 */
const TRAVEL_MAP_SHELF = UPPER_SHELVES[2];

/**
 * 칸에 책을 나누는 방식.
 * - pack: 앞 칸을 폭이 찰 때까지 꽉 채우고 넘치면 다음 칸(HJ A안, 2026-12-07). 실제 책이 쓰는 방식.
 *   "칸마다 조금씩"이면 책장이 성기게 보여서, 사람이 실제로 꽂듯 한 칸씩 채운다.
 * - count: 권수로 고르게 나눈다(시안의 48권 이하 데모 단계).
 * - width: 실제 폭의 합으로 고르게 나눈다(시안의 데모 단계·양옆 확장).
 */
export type AllocateMode = 'pack' | 'count' | 'width';

/**
 * 책을 선반들에 앞에서부터 꽂는다.
 * 칸 폭이나 높이를 넘는 책은 다음 칸으로, 다 못 꽂은 책은 remainder 로 돌려준다.
 */
export const allocate = (
  frames: (ShelfFrame & Pick<ShelfRow, 'props' | 'bookRight'> & { continueFromPrevious?: boolean })[],
  books: ShelfBook[],
  mode: AllocateMode = 'width',
  deskCalendar?: DeskCalendarPlacement,
  categoryDividers?: ShelfCategoryDividers,
  accents?: RoomPlanOptions['accents']
): { rows: ShelfRow[]; remainder: ShelfBook[] } => {
  let cursor = 0;
  let previousFreeWidth = 0;

  const rows = frames.map(({ continueFromPrevious, ...frame }, rowIndex) => {
    const { l, t, r, b, bookGap } = frame;
    const calendarRight = frame.label === deskCalendar?.shelfLabel
      ? deskCalendar.bookRight
      : r;
    const bookRight = Math.min(frame.bookRight ?? r, calendarRight);
    // 확장부와 달력 칸 사이의 그림 경계에서 남은 폭도 책과 소품을 함께 넣을 때 쓴다.
    let x = continueFromPrevious && previousFreeWidth > 0
      ? l - previousFreeWidth + SHELF_JOIN_GAP
      : l + 1.4;
    let skipped = 0;
    const slots: ShelfSlot[] = [];
    const rowsLeft = frames.length - rowIndex;
    const rowCap = Math.ceil((books.length - cursor) / rowsLeft);
    const targetWidth = mode === 'width'
      ? books.slice(cursor).reduce((total, book) => total + book.w * SHELF_UNIT, 0) / rowsLeft
      : 0;

    while (cursor < books.length) {
      const book = books[cursor];
      const width = book.w * SHELF_UNIT;
      const height = book.h * SHELF_UNIT;
      const categoryDivider = categoryDividers?.get(book.id);
      const dividerSpace = categoryDivider
        ? SHELF_CATEGORY_DIVIDER_SIZE +
          SHELF_CATEGORY_DIVIDER_GAP * (slots.length ? 2 : 1)
        : 0;
      const accent = accents?.get(book.id);
      const extra = accent ? accent.width + 2 * ACCENT_GAP : 0;
      const occupied = x - l - 1.4 - skipped;
      const start = bookGap &&
        x < bookGap.r + BOOK_EDGE_CLEARANCE &&
        x + dividerSpace + width + extra + BOOK_EDGE_CLEARANCE > bookGap.l
          ? bookGap.r + BOOK_EDGE_CLEARANCE
          : x;
      const bookX = start + dividerSpace;
      const requiredHeight = categoryDivider
        ? Math.max(height, SHELF_CATEGORY_DIVIDER_SIZE)
        : height;
      if (bookX + width + extra > bookRight - 1.1 ||
        Math.max(requiredHeight, accent?.height ?? 0) > b - t - 1) break;
      const balanced =
        mode === 'count'
          ? slots.length >= rowCap
          : mode === 'width' &&
            slots.length > 0 &&
            occupied + width / 2 > targetWidth;
      if (rowsLeft > 1 && balanced) break;
      slots.push({
        book,
        x: bookX,
        y: b - height,
        w: width,
        h: height,
        ...(categoryDivider && { categoryDivider }),
        ...(accent && { accent }),
      });
      cursor += 1;
      skipped += start - x;
      x = bookX + width + extra;
    }

    previousFreeWidth = slots.length && !bookGap && bookRight === r ? r - x : 0;
    return { ...frame, slots };
  });

  return { rows, remainder: books.slice(cursor) };
};

/** 예시 책만 끝 틈을 나눠 채운다. 기록한 책은 책등 두께를 유지한다. */
export const fillShelfRow = (
  row: ShelfRow,
  right = (row.bookRight ?? row.r) - 1.1
): ShelfRow => {
  const first = row.slots[0];
  const last = row.slots.at(-1);
  if (!first || !last || row.slots.length < 3 || row.bookGap || row.slots.some((slot) => slot.accent)) return row;

  const width = last.x + last.w - first.x;
  const space = right - first.x;
  if (width < space * 0.75 || width >= space) return row;

  const spineWidth = row.slots.reduce(
    (sum, slot) =>
      sum + (slot.book.kind === 'spine' && slot.book.demo ? slot.w : 0),
    0
  );
  if (spineWidth === 0) return row;

  const extra = Math.min((space - width) / spineWidth, 0.28);
  let offset = 0;
  const slots = row.slots.map((slot) => {
    const added =
      slot.book.kind === 'spine' && slot.book.demo ? slot.w * extra : 0;
    const updated = { ...slot, x: slot.x + offset, w: slot.w + added };
    offset += added;
    return updated;
  });
  return { ...row, slots };
};

export type RoomPlan = {
  stage: RoomStage;
  /** 벽 선반 또는 양쪽 책장 칸 */
  wall: ShelfRow[];
  /** 창 위 3칸(11칸 단계에서만) */
  upper: ShelfRow[];
  travelMapShelf?: ShelfFrame;
  deskCalendar?: DeskCalendarPlacement;
  shelfProfile?: ShelfProfilePlacement;
  authorShelf?: { name: string; frame: ShelfFrame };
  lifeBookShelf?: ShelfFrame;
  bookendShelf?: { label: string; left: number; right: number; bottom: number };
  /** 자리가 없어 못 꽂은 책 */
  remainder: ShelfBook[];
};

export type RoomPlanOptions = {
  accents?: ReadonlyMap<string, ShelfAccent>;
  pack?: boolean;
  categoryDividers?: ShelfCategoryDividers;
  reserveTravelMap?: boolean;
  reserveDeskCalendar?: boolean;
  reserveProfileFrame?: boolean;
  authorCollection?: AuthorCollection;
  showBookends?: boolean;
  cabinetShelves?: Record<Side, ShelfFrame[]>;
  reserveProps?: readonly ShelfPropReservation[];
  reserveLifeBookShelf?: boolean;
  featuredLifeBookIds?: readonly string[];
};

const positionBookends = (rows: ShelfRow[], excludedShelf?: string) => {
  const row = [...rows].reverse().find(({ label, l, r, slots, props }) => {
    if (label === excludedShelf || props?.length || slots.some((slot) => slot.accent)) return false;
    const first = slots[0];
    const last = slots.at(-1);
    return (
      slots.length >= 2 && last && r - l - (last.x + last.w - first.x) >= 23
    );
  });
  if (!row) return { rows };
  const first = row.slots[0];
  const last = row.slots.at(-1)!;
  const width = last.x + last.w - first.x;
  const left = (row.l + row.r - width) / 2;
  const dx = left - first.x;
  return {
    rows: rows.map((candidate) =>
      candidate === row
        ? {
            ...row,
            slots: row.slots.map((slot) => ({ ...slot, x: slot.x + dx })),
          }
        : candidate
    ),
    bookendShelf: {
      label: row.label,
      left,
      right: left + width,
      bottom: row.b,
    },
  };
};

const findAuthorRow = (
  frames: ShelfFrame[],
  shown: ShelfBook[],
  collection: AuthorCollection | undefined,
  categoryDividers?: ShelfCategoryDividers
) => {
  if (!collection) return undefined;
  const authorIds = new Set(collection.books.map(({ id }) => id));
  const authorBooks = shown.filter(({ id }) => authorIds.has(id));
  // 위쪽에 있는 칸부터 확인한다. 맞지 않는 표지 책은 책 폭에 맞는 다른 칸에 둔다.
  for (const frame of [...frames].reverse()) {
    const [row] = allocate(
      [frame], authorBooks, 'pack', undefined, categoryDividers
    ).rows;
    if (row.slots.length >= 3) return { frame, row, name: collection.name };
  }
  return undefined;
};

const allocateUpperShelves = (
  books: ShelfBook[],
  mode: AllocateMode,
  travelMapShelf?: ShelfFrame,
  frames = UPPER_SHELVES.filter((frame) => frame !== travelMapShelf),
  categoryDividers?: ShelfCategoryDividers,
  accents?: RoomPlanOptions['accents']
) => {
  const result = allocate(frames, books, mode, undefined, categoryDividers, accents);
  return {
    rows: travelMapShelf
      ? [...result.rows, { ...travelMapShelf, slots: [] }]
      : result.rows,
    remainder: result.remainder,
  };
};

const reserveShelfProps = (
  frames: ShelfFrame[],
  props: readonly ShelfPropReservation[]
) => {
  const reserved = new Map<string, Pick<ShelfRow, 'props' | 'bookRight'>>();
  for (const prop of props) {
    const fits = ({ l, r, t, b, label }: ShelfFrame) =>
      b - t >= prop.height + 2 &&
      (reserved.get(label)?.bookRight ?? r) - prop.width - 6 >= l + (r - l) * 0.45;
    const frame = frames.find((row) => !reserved.has(row.label) && fits(row)) ?? frames.find(fits);
    if (!frame) continue;

    const previous = reserved.get(frame.label);
    const right = previous?.bookRight ?? frame.r;
    reserved.set(frame.label, {
      bookRight: right - prop.width - 6,
      props: [...(previous?.props ?? []), { ...prop, cx: right - 3 - prop.width / 2 }],
    });
  }
  return reserved;
};

/**
 * 단계에 맞춰 방 전체 배치를 만든다.
 * 창 위 3칸은 11칸 단계에서만 열고, 아래 칸에 다 못 꽂은 책이 이어서 올라간다.
 *
 * pack(실제 책): 단계의 "권수"로 자르지 않고 칸이 꽉 찰 때까지 꽂는다.
 * 양쪽 책장은 아래 단부터 왼쪽 → 오른쪽 → 한 단 위 순서로 채운다. 왼쪽 책장을 다 채운 뒤에야
 * 오른쪽이 시작되면 한쪽만 꽉 차고 반대쪽이 비어 보여서다.
 * pack 이 아니면(데모 단계) 시안처럼 단계 권수까지 칸마다 고르게 나눈다.
 */
export const roomPlan = (
  stage: number,
  books: ShelfBook[],
  options: RoomPlanOptions = {}
): RoomPlan => planRoomSections(stage, books, options).plan;

export const planRoomSections = (
  stage: number,
  books: ShelfBook[],
  options: RoomPlanOptions,
  wings?: Record<Side, ShelfFrame[]>
): { plan: RoomPlan; wings: Record<Side, ShelfRow[]> } => {
  const size = ROOM_STAGES[stage - 1];
  const left =
    options.cabinetShelves?.left ??
    CABINET_SHELVES.left.slice(0, size.left ?? 0);
  const right =
    options.cabinetShelves?.right ??
    CABINET_SHELVES.right.slice(0, size.right ?? 0);
  const cabinets = Array.from(
    { length: Math.max(left.length, right.length) },
    (_, i) =>
      [left[i], right[i]].filter((frame): frame is ShelfFrame => !!frame)
  ).flat();
  const frames = size.ledges ? WALL_LEDGES.slice(0, size.ledges) : cabinets;
  // 벽 달력이 가려지면 책상 왼쪽, 서랍장 바로 위의 첫 칸을 쓴다.
  const calendarFrame =
    options.reserveDeskCalendar && (size.left ?? 0) >= 3 ? left[0] : undefined;
  const deskCalendar = calendarFrame && deskCalendarAt(calendarFrame);
  const profileShelf = options.reserveProfileFrame ? left[0] : undefined;
  const profileRight = profileShelf && (deskCalendar?.bookRight ?? profileShelf.r - SHELF_PROFILE_FRAME.gap);
  const shelfProfile = profileShelf && profileRight !== undefined ? {
    shelfLabel: profileShelf.label,
    cx: profileRight - SHELF_PROFILE_FRAME.w / 2,
    bottom: profileShelf.b,
    bookRight: profileRight - SHELF_PROFILE_FRAME.w - SHELF_PROFILE_FRAME.gap,
  } : undefined;

  const shown = options.pack
    ? books
    : books.slice(0, Math.min(books.length, size.count));
  const authorRow = findAuthorRow(
    frames.filter((frame) => frame !== calendarFrame && frame !== profileShelf),
    shown,
    options.authorCollection,
    options.categoryDividers
  );
  const authorIds = new Set(authorRow?.row.slots.map(({ book }) => book.id));
  const travelMapShelf = size.upper && options.reserveTravelMap
    ? TRAVEL_MAP_SHELF
    : undefined;
  const lifeBookShelf = size.upper && options.reserveLifeBookShelf
    ? UPPER_SHELVES[1]
    : undefined;
  const topFrames = size.upper
    ? UPPER_SHELVES.filter((frame) => frame !== travelMapShelf && frame !== lifeBookShelf)
    : [];
  const reservable = [...frames.slice(2), ...topFrames, ...frames.slice(0, 2)]
    .filter((frame) => frame !== calendarFrame && frame !== profileShelf && frame !== authorRow?.frame);
  const reserved = reserveShelfProps(
    reservable,
    size.ledges ? [] : (options.reserveProps ?? [])
  );
  const withReservations = (frame: ShelfFrame) => ({
    ...frame,
    ...reserved.get(frame.label),
    continueFromPrevious: !!wings && !!options.pack && frame === calendarFrame,
    ...(shelfProfile && frame === profileShelf ? { bookRight: shelfProfile.bookRight } : {}),
  });
  // 한 단은 왼쪽 바깥 → 창 왼쪽 → 창 오른쪽 → 오른쪽 바깥으로 이어진다.
  // 전용 진열 칸만 건너뛰고, 책을 다 꽂은 뒤 그림의 좌표계별로 다시 나눈다.
  const orderedFrames = wings
    ? left.flatMap((frame, i) => [wings.left[i], frame, right[i], wings.right[i]])
    : frames;
  const onWall = allocate(
    orderedFrames.filter((frame) => frame !== authorRow?.frame).map(withReservations),
    shown.filter(({ id }) => !authorIds.has(id)),
    options.pack ? 'pack' : shown.length <= 48 ? 'count' : 'width',
    deskCalendar,
    options.categoryDividers,
    options.accents
  );
  const byLabel = new Map(onWall.rows.map((row) => [row.label, row]));
  if (authorRow) byLabel.set(authorRow.frame.label, authorRow.row);
  const rowFor = (frame: ShelfFrame) => byLabel.get(frame.label)!;
  const wall = frames.map(rowFor);
  const authorShelf = authorRow && {
    name: authorRow.name,
    frame: authorRow.frame,
  };
  const arranged = options.showBookends && !options.categoryDividers
    ? positionBookends(wall, deskCalendar?.shelfLabel ?? shelfProfile?.shelfLabel)
    : { rows: wall };
  const rest = [...onWall.remainder, ...books.slice(shown.length)];

  const upperFrames = wings
    ? [wings.left.at(-1)!, ...topFrames, wings.right.at(-1)!]
    : topFrames;
  const onTop = allocateUpperShelves(
    rest,
    options.pack ? 'pack' : 'width',
    travelMapShelf,
    upperFrames.map(withReservations),
    options.categoryDividers,
    options.accents
  );
  for (const row of onTop.rows) byLabel.set(row.label, row);
  return {
    plan: {
      stage: size,
      wall: arranged.rows,
      upper: size.upper ? UPPER_SHELVES.filter((frame) => frame !== lifeBookShelf).map(rowFor) : [],
      travelMapShelf,
      lifeBookShelf,
      deskCalendar,
      shelfProfile,
      authorShelf,
      bookendShelf: arranged.bookendShelf,
      remainder: onTop.remainder,
    },
    wings: { left: wings?.left.map(rowFor) ?? [], right: wings?.right.map(rowFor) ?? [] },
  };
};

/**
 * 실제 책을 꽉 채워 꽂았을 때 다 들어가는 가장 작은 단계(HJ A안, 2026-12-07).
 * 시안의 권수 기준(8·16·24·48권…)은 책 두께를 모르니 칸이 남아도 다음 단계로 넘어갔다.
 * 표지 책(폭 140mm)처럼 넓은 책이 많으면 같은 권수라도 더 큰 단계가 된다.
 * 다 안 들어가면 11칸 벽장 — 넘친 책은 remainder 로 남는다.
 */
export const stageForBooks = (
  books: ShelfBook[],
  options: RoomPlanOptions = {}
): number => {
  for (let stage = 1; stage < LAST_STAGE; stage += 1) {
    if (
      roomPlan(stage, books, { ...options, pack: true }).remainder.length === 0
    ) {
      return stage;
    }
  }
  return LAST_STAGE;
};

/** 양옆 확장 책장 한 쪽이 담는 권수(시안 wide-shelf.js 의 116권) */
export const WING_CAPACITY = 116;

// 상단 원화에서 각 칸막이의 중앙을 경계로 쓴다.
export const TOP_SHELF_CROPS = [
  { x: 65, w: 134.5 },
  { x: 199.5, w: 138 },
  { x: 337.5, w: 135.5 },
] as const;

/**
 * 양옆 확장 책장의 칸 — 가운데 책장 칸을 offset 만큼 옮기고, 창 위 칸 하나를 이어 붙인다.
 * 창 위 칸은 가운데 책장 폭에 맞게 눌러 그려지므로(그림을 잘라 늘림) 칸 좌표도 같은 비율로 바꾼다.
 */
export const wingFrames = (
  side: Side,
  cabinetRow: { x: number; w: number },
  crop = TOP_SHELF_CROPS[side === 'left' ? 0 : 2]
): ShelfFrame[] => {
  const fromTop = UPPER_SHELVES[side === 'left' ? 0 : 2];
  const mapX = (value: number) =>
    cabinetRow.x + ((value - crop.x) * cabinetRow.w) / crop.w;
  return [
    ...CABINET_SHELVES[side],
    { ...fromTop, l: mapX(fromTop.l), r: mapX(fromTop.r), label: '' },
  ];
};

/** 데모 책을 offset 부터 count 권 돌려 쓴다(시안처럼 169권을 돌려가며 채운다) */
export const cycleBooks = (
  books: ShelfBook[],
  start: number,
  count: number
): ShelfBook[] =>
  books.length === 0
    ? []
    : Array.from(
        { length: count },
        (_, i) => books[(start + i) % books.length]
      );

export type WidePlan = {
  center: RoomPlan;
  /** 양옆 확장 책장에 꽂을 책(실제 책이 먼저, 빈자리는 예시 책) */
  wings: Record<Side, ShelfBook[]>;
  /** 실제 책도 예시 책도 자리가 없어 못 꽂은 실제 책 권수 */
  overflow: number;
};

/**
 * 11칸 벽장 + 양옆 확장 배치.
 *
 * 실제 책은 가운데 11칸(아래 단부터 꽉 채움) → 왼쪽 확장 → 오른쪽 확장 순으로 이어 꽂는다.
 * 실제 책이 모자라 빈 "추가 칸"(창 위 3칸·양옆)은 fillSamples 일 때만 예시 책으로 채운다
 * — 예시 책은 데모일 뿐 사용자 기록이 아니다(HJ, 2026-12-07).
 * 칸을 넘는 책(1,000권 자동 배치)은 후속 범위라 overflow 로 권수만 알린다.
 */
export const widePlan = (
  books: ShelfBook[],
  samples: ShelfBook[],
  fillSamples: boolean,
  options: Omit<RoomPlanOptions, 'pack'> = {}
): WidePlan => {
  const center = roomPlan(LAST_STAGE, books, { ...options, pack: true });
  const hasRealOnTop = center.upper.some((row) => row.slots.length > 0);
  const upper =
    hasRealOnTop || !fillSamples
      ? center.upper
      : allocateUpperShelves(
          cycleBooks(samples, 5, 76),
          'width',
          center.travelMapShelf,
          center.upper.filter(({ label }) => label !== center.travelMapShelf?.label)
        ).rows;

  const rest = center.remainder;
  const pad = (real: ShelfBook[], start: number) =>
    fillSamples
      ? [
          ...real,
          ...cycleBooks(
            samples,
            start + real.length,
            WING_CAPACITY - real.length
          ),
        ]
      : real;
  const left = rest.slice(0, WING_CAPACITY);
  const right = rest.slice(WING_CAPACITY, WING_CAPACITY * 2);

  return {
    center: { ...center, upper, remainder: [] },
    wings: { left: pad(left, 19), right: pad(right, 77) },
    overflow: Math.max(0, rest.length - WING_CAPACITY * 2),
  };
};

/**
 * 단계의 선반 칸 수 — "2단 | 2단"보다 "4단"이 한눈에 들어와서(HJ 12/8) 한 해 결산에 쓴다.
 * 벽 선반은 선반 수, 책장은 왼쪽 + 오른쪽 + 창 위 3칸.
 */
export const shelfCount = (stage: number): number => {
  const size = ROOM_STAGES[stage - 1];
  return (
    size.ledges ?? (size.left ?? 0) + (size.right ?? 0) + (size.upper ? 3 : 0)
  );
};

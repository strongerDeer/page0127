import { DEFAULT_HEIGHT_MM } from '@/entities/book/model/shelfHeight';

import { SHELF_TASTE_ART } from '../config/sceneAssets';
import {
  type RoomPlan,
  SHELF_CATEGORY_DIVIDER_GAP,
  SHELF_CATEGORY_DIVIDER_SIZE,
  SHELF_UNIT,
  type ShelfPropReservation,
  type ShelfRow,
} from './shelfLayout';
import { shelfTasteHeight } from './shelfPropReservations';

import type { ShelfTasteId } from './tasteProps';

const WALL_INSET = 6;
const ITEM_GAP = 4;
const BOOK_SCALE: Partial<Record<ShelfTasteId, number>> = { candle: 0.78, flowers: 0.9 };

export type ShelfTastePlacement = {
  id: ShelfTasteId;
  rowIndex: number;
  cx: number;
  bottom: number;
  size: number;
};

/** Use the space left after books and fixtures have been assigned their shelves. */
export const placeShelfTastes = (
  rows: readonly ShelfRow[],
  ids: readonly ShelfTasteId[],
  reservedRows: readonly (number | undefined)[] = []
): ShelfTastePlacement[] => {
  if (!ids.length) return [];
  const spaces = rows.flatMap((row, rowIndex) => {
    if (reservedRows.includes(rowIndex)) return [];
    const occupied = row.slots.map(({ x, w, categoryDivider }) => ({
      l: x - (categoryDivider ? SHELF_CATEGORY_DIVIDER_SIZE + SHELF_CATEGORY_DIVIDER_GAP : 0),
      r: x + w,
    }));
    if (row.bookGap) occupied.push(row.bookGap);
    occupied.sort((a, b) => a.l - b.l);

    const spaces = [];
    let left = row.l + WALL_INSET;
    const limit = row.r - WALL_INSET;
    for (const { l, r } of occupied) {
      const right = Math.min(l - ITEM_GAP, limit);
      if (right > left) spaces.push({ rowIndex, left, right });
      left = Math.max(left, r + ITEM_GAP);
    }
    if (limit > left) spaces.push({ rowIndex, left, right: limit });
    return spaces;
  });
  const usedRows = new Set<number>();
  const placements: (ShelfTastePlacement & { space: (typeof spaces)[number] })[] = [];

  // 먼저 한 줄이 필요한 석고상 세트의 자리를 잡는다.
  const ordered = ids.includes('plaster-bust')
    ? ['plaster-bust' as const, ...ids.filter((id) => id !== 'plaster-bust')]
    : ids;
  for (const id of ordered) {
    const aspect = SHELF_TASTE_ART[id].aspect;
    const height = shelfTasteHeight(id);
    const scale = BOOK_SCALE[id];
    const candidates = spaces.flatMap((space) => {
      const row = rows[space.rowIndex];
      const bookHeight = row.slots.length
        ? Math.max(...row.slots.map(({ h }) => h))
        : DEFAULT_HEIGHT_MM * SHELF_UNIT * 0.9;
      const size = Math.min(
        scale === undefined ? height : bookHeight * scale,
        29,
        (row.b - row.t) * 0.7,
        (space.right - space.left) / aspect
      );
      return size >= height * 0.73 ? [{ space, size, bottom: row.b }] : [];
    });
    // 빈 칸이 여러 개여도 네 점은 기본 석고상이 있던 오른쪽 아래에 모은다.
    const fullRow = id === 'plaster-bust' && candidates
      .filter(({ space, size }) =>
        size >= height * 0.9 && !rows[space.rowIndex].slots.length && !rows[space.rowIndex].bookGap
      )
      .sort((a, b) => b.bottom - a.bottom || b.space.right - a.space.right)[0];
    const candidate = fullRow || candidates.find(({ space }) => !usedRows.has(space.rowIndex)) || candidates[0];
    if (!candidate) continue;

    const { space, size, bottom } = candidate;
    const width = size * aspect;
    placements.push({ space, id, rowIndex: space.rowIndex, size, bottom, cx: space.left + width / 2 });
    space.left += width + ITEM_GAP;
    usedRows.add(space.rowIndex);
  }

  // 한 칸의 왼쪽에 몰리지 않도록 책과 고정 장식 사이의 남은 폭을 양쪽으로 나눈다.
  return placements.map(({ space, ...placement }) => {
    const slack = space.right - space.left + ITEM_GAP;
    return { ...placement, cx: placement.cx + slack / 2 };
  });
};

// 한두 권만 따로 떨어지지 않게 작은 소품만 긴 책 묶음 안으로 옮긴다.
const BOOK_ACCENTS: readonly ShelfTasteId[] = [
  'astronomy-telescope', 'candle', 'flask', 'brushes', 'hourglass', 'frame', 'flowers',
];

const MAX_BOOK_ACCENTS = 3;

// 확장 책장에서는 윗칸만 비기 쉽다. 책이 길게 이어지는 단에 좌우를 번갈아
// 한 자리씩 확보하고, 실제 책 사이 위치는 일반 책장과 같은 방식으로 계산한다.
export const wideShelfAccents = (plan: RoomPlan, tastes: readonly ShelfPropReservation[]) => {
  const small = tastes.filter(({ id }) => BOOK_ACCENTS.some((accent) => accent === id));
  const protectedLabels = new Set([
    plan.deskCalendar?.shelfLabel, plan.shelfProfile?.shelfLabel,
    plan.authorShelf?.frame.label, plan.bookendShelf?.label,
  ]);
  const result: ShelfPropReservation[] = [];
  for (let i = 0; i < plan.wall.length && result.length < Math.min(MAX_BOOK_ACCENTS, small.length); i += 2) {
    const preferred = result.length % 2 === 0 ? 1 : 0;
    const row = [plan.wall[i + preferred], plan.wall[i + 1 - preferred]].find((item) =>
      item && !item.props?.length && !item.bookGap && !protectedLabels.has(item.label) &&
      item.slots.length >= 9
    );
    if (row) result.push({ ...small[result.length], shelfLabel: row.label });
  }
  return result;
};

export const interleaveShelfTastes = (
  cabinets: readonly ShelfRow[],
  wings: readonly ShelfRow[],
  placements: readonly ShelfTastePlacement[],
  wallCount: number,
  protectedRows: readonly (number | undefined)[] = []
) => {
  const rows = [...cabinets];
  const tastes = [...placements];
  const accents: number[] = [];
  for (const id of BOOK_ACCENTS) {
    if (accents.length >= MAX_BOOK_ACCENTS) break;
    const index = tastes.findIndex((item) => item.id === id);
    if (index < 0) continue;
    const item = tastes[index];
    // 확장 책장은 책과 소품이 서로 다른 좌표 칸에 있어도 한 판으로 이어진다.
    const wing = wings[item.rowIndex - cabinets.length];
    if (wing?.slots.length) continue;
    const target = wing
      ? cabinets.findIndex((row, i) => i < wallCount && Math.abs(row.b - wing.b) <= 1 &&
          Math.min(Math.abs(row.l - wing.r), Math.abs(row.r - wing.l)) < 20)
      : item.rowIndex;
    if (target < 0 || target >= wallCount || protectedRows.includes(target)) continue;
    const row = cabinets[target];
    const { slots } = row;
    if (row.bookGap || slots.length < 9 || slots.some((s) => s.categoryDivider || s.categoryLabel)) continue;
    // 좌우 한 쌍인 벽장에서는 같은 높이나 같은 쪽의 연속된 두 단에 반복하지 않는다.
    if (accents.some((i) => Math.floor(i / 2) === Math.floor(target / 2) || Math.abs(i - target) === 2)) continue;

    const width = item.size * SHELF_TASTE_ART[id].aspect;
    const first = slots[0].x;
    const last = slots.at(-1)!;
    const end = last.x + last.w;
    const left = item.cx < first;
    const edge = left ? first : end;
    const distance = (left ? edge - item.cx : item.cx - edge) - width / 2;
    if (distance < ITEM_GAP - 0.01 || distance > 60) continue;
    // 이미 확보된 소품 자리까지만 책을 옮긴다. 중간에 다른 장식이 있으면 건너뛴다.
    const between = (x: number) => left ? x > item.cx && x < edge : x < item.cx && x > edge;
    if (wing?.bookGap && between((wing.bookGap.l + wing.bookGap.r) / 2)) continue;
    if (tastes.some((other) => Math.abs(other.bottom - row.b) <= 1 && between(other.cx))) continue;
    if (!left && row.props?.length && row.props.at(-1)?.id !== id) continue;

    const gap = Math.min(7, distance / 2);
    const shift = (left ? -1 : 1) * (width + gap * 2);
    const split = Math.round(slots.length * (left ? 0.36 : 0.58));
    const boundary = slots[split].x;
    const cx = boundary + shift / 2;
    rows[target] = {
      ...row,
      slots: slots.map((slot, i) => (i < split) === left ? { ...slot, x: slot.x + shift } : slot),
      bookGap: { l: cx - width / 2, r: cx + width / 2 },
    };
    tastes[index] = { ...item, cx, bottom: row.b, rowIndex: target };
    accents.push(target);
  }
  return { rows, tastes };
};

/** 이미 잡은 자리는 움직이지 않고, 앞 책이 도착한 달부터 소품을 그린다. */
export const reachedShelfTaste = (
  { rowIndex, cx, id }: ShelfTastePlacement,
  rows: readonly ShelfRow[],
  visibleBookIds?: ReadonlySet<string>
) => {
  const row = rows[rowIndex];
  if (!visibleBookIds || !row) return true;
  const between = row.bookGap && cx >= row.bookGap.l && cx <= row.bookGap.r;
  if (!between && !row.props?.some((prop) => prop.id === id && prop.shelfLabel)) return true;
  const before = row.slots.findLast(({ x, w }) => x + w <= cx);
  return !before || visibleBookIds.has(before.book.id);
};

/** 책 사이에 다 들어가지 않으면 양쪽 책장 윗판에 폭을 고르게 나눠 놓는다. */
export const placeOnCabinetTops = (
  tops: readonly ShelfRow[],
  ids: readonly ShelfTasteId[],
  rowOffset: number
): ShelfTastePlacement[] => {
  if (!tops.length || !ids.length) return [];
  const groups = tops.map(() => ({ width: 0, items: [] as ShelfTasteId[] }));
  const items = ids.map((id) => ({ id, width: shelfTasteHeight(id) * SHELF_TASTE_ART[id].aspect }));
  for (const { id, width } of items.sort((a, b) => b.width - a.width)) {
    const group = groups.reduce((a, b) => a.width <= b.width ? a : b);
    group.items.push(id);
    group.width += width + ITEM_GAP;
  }
  return groups.flatMap(({ width, items }, index) => {
    if (!items.length) return [];
    const { l, r, b } = tops[index];
    const span = width - ITEM_GAP;
    const scale = Math.min(1, (r - l - 2 * WALL_INSET) / span);
    let x = (l + r - span * scale) / 2;
    return items.map((id) => {
      const size = shelfTasteHeight(id) * scale;
      const width = size * SHELF_TASTE_ART[id].aspect;
      const cx = x + width / 2;
      x += width + ITEM_GAP * scale;
      return { id, size, cx, bottom: b, rowIndex: rowOffset + index };
    });
  });
};

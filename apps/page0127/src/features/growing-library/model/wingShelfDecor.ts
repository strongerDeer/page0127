import { PLASTER_CASTS, ROOM_SIGNATURE_PROPS } from '../config/sceneAssets';

import type { ShelfRow, Side } from './shelfLayout';

const ASSET_ROOT = '/images/library-preview/props/wing-shelf';

// WebP sprites share a 256px canvas, a 208px long painted edge and a y=232 foot.
const CANVAS_TO_ART = 256 / 208;
const FOOT = 232 / 256;

type ShelfObject = {
  id: string;
  src: string;
  w: number;
  h: number;
  foot: number;
  artWidth: number;
  at: number;
  setback?: number;
  shadow: number;
};

const sprite = (
  id: string,
  size: number,
  at: number,
  shadow: number,
  setback?: number
): ShelfObject => ({
  id,
  src: `${ASSET_ROOT}/${id}.webp`,
  w: size * CANVAS_TO_ART,
  h: size * CANVAS_TO_ART,
  foot: FOOT,
  artWidth: size,
  at,
  setback,
  shadow,
});

const signature = (
  prop: keyof typeof ROOM_SIGNATURE_PROPS,
  at: number
): ShelfObject => {
  const art = ROOM_SIGNATURE_PROPS[prop];
  return { ...art, artWidth: art.w, at, shadow: art.w * 0.35 };
};

type DecorGroup = { id: string; objects: ShelfObject[] };

// null은 기본 장식을 비워 두고 책과 획득한 소품에 내주는 칸이다.
const rightBottom: (DecorGroup | null)[] = [
  {
    id: 'casts',
    objects: PLASTER_CASTS.companions.map((id, index) =>
      sprite(id, PLASTER_CASTS.height / CANVAS_TO_ART, 0.29 + index * 0.21, 6)
    ),
  },
  null,
  {
    id: 'tulips',
    objects: [sprite('pebble-tulip-vase-v1', 41, 0.58, 8)],
  },
];
const rightTop: DecorGroup[] = [
  {
    id: 'perfume',
    objects: [
      sprite('amber-perfume-bottle-v2', 20, 0.31, 7),
      sprite('sage-perfume-bottle-v1', 27, 0.45, 3.6, 0.34),
      sprite('rose-perfume-bottle-v1', 19.5, 0.58, 4.2, 0.08),
      sprite('blue-perfume-bottle-v1', 23, 0.72, 5, 0.25),
    ],
  },
  {
    id: 'armillary',
    objects: [sprite('brass-armillary-v2', 41, 0.5, 11)],
  },
];
const stationery: DecorGroup = {
  id: 'stationery',
  objects: [signature('ink', 0.35), sprite('bookmark-tray-v3', 27.75, 0.68, 11.25)],
};
const letters: DecorGroup = {
  id: 'letters',
  objects: [signature('letters', 0.37)],
};
const gears: DecorGroup = { id: 'gears', objects: [signature('gears', 0.39)] };

/** Rows run bottom to top. Keep each group on its own shelf as the room grows. */
export const wingShelfDecor = (
  side: Side,
  rows: readonly ShelfRow[],
  activeSignature?: string,
  showDavid = false
) => {
  if (rows.length < 5) return [];
  const compact = rows.length > 5;
  const groups =
    side === 'left'
      ? [null, stationery, null, null, compact ? letters : null]
      : [...rightBottom, ...(compact ? [gears] : []), ...rightTop];

  return groups.flatMap((group, index) => {
    if (!group) return [];
    const { id, objects } = group;
    const row = rows[index];
    // 다비드가 있으면 네 점을 하나의 취향 소품으로 배치한다.
    if (row.slots.length || (id === 'casts' && showDavid)) return [];

    const remaining = objects.filter((object) => object.id !== activeSignature);
    const visible = remaining.length
      ? remaining
      : [signature('knitting', objects[0].at)];
    const scale = Math.min(1, (row.r - row.l) / 109);
    const shelfDepth = 0.35;
    const center = (at: number) => row.l + (row.r - row.l) * at;
    const halfArt = ({ artWidth }: ShelfObject) => (artWidth * scale) / 2;
    const left = Math.min(...visible.map((object) => center(object.at) - halfArt(object)));
    const right = Math.max(...visible.map((object) => center(object.at) + halfArt(object)));
    const margin = id === 'gears' || id === 'armillary' ? 24 : id === 'casts' ? 18 : 11;
    const towardEnd = side === 'left'
      ? Math.min(0, row.l + margin - left)
      : Math.max(0, row.r - margin - right);
    return [
      {
        id,
        rowIndex: index,
        objects: visible.map(({ id, src, w, h, foot, at, shadow, setback = 0 }) => {
          const cx = center(at) + towardEnd;
          const bottom = row.b - shelfDepth - setback;
          // The brass model rests on two separate feet.
          const contacts = id === 'gears'
            ? [43 / 512, 468.5 / 512].map((at) => ({
                x: cx + (at - 0.5) * w * scale,
                radius: 2.6 * scale,
              }))
            : [{ x: cx, radius: shadow * scale }];
          return {
            id,
            bottom,
            contacts,
            part: {
              src,
              x: cx - (w * scale) / 2,
              y: bottom - h * scale * foot,
              w: w * scale,
              h: h * scale,
            },
          };
        }),
      },
    ];
  });
};

/** 기본 장식 양옆의 빈자리도 쓰되, 세트 사이에 다른 소품을 끼워 넣지 않는다. */
export const wingTasteShelves = (
  rows: readonly ShelfRow[],
  decorations: ReturnType<typeof wingShelfDecor>,
  offset: number
): ShelfRow[] => rows.map((row, index) => {
  const group = decorations.find(({ rowIndex }) => rowIndex === index);
  const gap = group ? {
    l: Math.min(...group.objects.map(({ part }) => part.x)),
    r: Math.max(...group.objects.map(({ part }) => part.x + part.w)),
  } : row.bookGap;
  return {
    ...row,
    l: row.l + offset,
    r: row.r + offset,
    bookGap: gap && { l: gap.l + offset, r: gap.r + offset },
    slots: row.slots.map((slot) => ({ ...slot, x: slot.x + offset })),
  };
});

// 선반을 새로 예약하지 않는다. 책과 획득 소품을 모두 배치한 뒤 빈 칸에만 놓는다.
const reading = sprite('reading-plaster-figure-v1', 28, 0.43, 8);
const tissue = sprite('ceramic-tissue-case-v2', 39, 0.60, 17);
const nefertiti = sprite('nefertiti-plaster-bust-v1', 29, 0.52, 5);
const victory = sprite('winged-victory-v1', 34, 0.43, 6);

// 기본 책장은 아래부터 좌우 한 쌍에 하나. 확장 책장은 기존 장식이 없는 단만 쓴다.
const cabinetArt = [undefined, tissue, victory, nefertiti, reading, reading];
const leftArt = [reading, undefined, nefertiti, undefined, undefined, victory];
const rightArt = [undefined, tissue];

export const emptyShelfObjects = (
  rows: readonly ShelfRow[],
  occupied: ReadonlySet<number>,
  wingStart?: number,
) => {
  const used = new Set<string>();
  const wingHeight = wingStart === undefined ? 0 : (rows.length - wingStart) / 2;
  return rows.flatMap((row, rowIndex) => {
    if (row.slots.length || row.bookGap || row.props?.length || occupied.has(rowIndex)) return [];
    const wingIndex = rowIndex - (wingStart ?? 0);
    const item = wingStart === undefined
      ? cabinetArt[Math.floor(rowIndex / 2)]
      : wingIndex < wingHeight ? leftArt[wingIndex] : rightArt[wingIndex - wingHeight];
    if (!item || used.has(item.id)) return [];
    const { id, src, at, w, foot, shadow } = item;
    const size = Math.min(w, (row.b - row.t - 4) * CANVAS_TO_ART, (row.r - row.l) * 0.75);
    if (size < w * 0.7) return [];
    used.add(id);
    const cx = row.l + (row.r - row.l) * at;
    const bottom = row.b - 0.35;
    return [{
      id, rowIndex, cx, bottom, shadow: shadow * size / w,
      part: { src, x: cx - size / 2, y: bottom - size * foot, w: size, h: size },
    }];
  });
};

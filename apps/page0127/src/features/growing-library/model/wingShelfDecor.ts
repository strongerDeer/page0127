import { ROOM_SIGNATURE_PROPS } from '../config/sceneAssets';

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
  at: number;
  shadow: number;
};

const sprite = (
  id: string,
  size: number,
  at: number,
  shadow: number
): ShelfObject => ({
  id,
  src: `${ASSET_ROOT}/${id}.webp`,
  w: size * CANVAS_TO_ART,
  h: size * CANVAS_TO_ART,
  foot: FOOT,
  at,
  shadow,
});

const signature = (
  prop: keyof typeof ROOM_SIGNATURE_PROPS,
  at: number
): ShelfObject => {
  const art = ROOM_SIGNATURE_PROPS[prop];
  return { ...art, foot: 1, at, shadow: art.w * 0.35 };
};

type DecorGroup = { id: string; objects: ShelfObject[]; offset?: number };

const rightBottom: DecorGroup[] = [
  {
    id: 'casts',
    objects: [
      sprite('agrippa-plaster-bust-v3', 43, 0.19, 9),
      sprite('venus-plaster-head-v3', 43, 0.5, 9),
      sprite('julien-plaster-head-v3', 43, 0.81, 9),
    ],
    offset: -1,
  },
  {
    id: 'tissue-case',
    objects: [sprite('ceramic-tissue-case-v2', 53, 0.48, 21)],
    offset: 1.5,
  },
  {
    id: 'tulips',
    objects: [sprite('pebble-tulip-vase-v1', 41, 0.58, 8)],
    offset: 1.8,
  },
];
const rightTop: DecorGroup[] = [
  {
    id: 'perfume',
    objects: [
      sprite('amber-perfume-bottle-v2', 21, 0.26, 8),
      sprite('sage-perfume-bottle-v1', 28, 0.42, 4),
      sprite('rose-perfume-bottle-v1', 20, 0.57, 6.5),
      sprite('blue-perfume-bottle-v1', 25, 0.74, 6),
    ],
    offset: 1.2,
  },
  {
    id: 'armillary',
    objects: [sprite('brass-armillary-v2', 41, 0.5, 11)],
    offset: 1.9,
  },
];
const leftBottom: DecorGroup[] = [
  { id: 'stones', objects: [signature('stones', 0.61)], offset: -1 },
  {
    id: 'stationery',
    objects: [signature('ink', 0.35), sprite('bookmark-tray-v2', 37, 0.68, 15)],
    offset: 1.5,
  },
  { id: 'magnifier', objects: [signature('magnifier', 0.39)] },
  { id: 'photo-album', objects: [signature('photoAlbum', 0.6)], offset: 1.2 },
];
const david: DecorGroup = {
  id: 'david',
  objects: [sprite('david-plaster-bust-v2', 43, 0.44, 9)],
  offset: 1.4,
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
  activeSignature?: string
) => {
  if (rows.length < 5) return [];
  const compact = rows.length > 5;
  const groups =
    side === 'left'
      ? [...leftBottom, ...(compact ? [letters] : []), david]
      : [...rightBottom, ...(compact ? [gears] : []), ...rightTop];

  return groups.flatMap(({ id, objects, offset = 0 }, index) => {
    const row = rows[index];
    if (row.slots.length) return [];

    const remaining = objects.filter((object) => object.id !== activeSignature);
    const visible = remaining.length
      ? remaining
      : [signature('knitting', objects[0].at)];
    const scale = Math.min(1, (row.r - row.l) / 109);
    const bottom = row.b + offset;
    return [
      {
        id,
        objects: visible.map(({ id, src, w, h, foot, at, shadow }) => {
          const cx = row.l + (row.r - row.l) * at;
          return {
            id,
            cx,
            bottom,
            shadow: shadow * scale,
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

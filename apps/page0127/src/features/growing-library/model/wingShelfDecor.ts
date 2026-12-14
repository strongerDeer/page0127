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

const rightBottom: DecorGroup[] = [
  {
    id: 'casts',
    objects: [
      sprite('agrippa-plaster-bust-v3', 43, 0.19, 9),
      sprite('venus-plaster-head-v3', 43, 0.5, 9),
      sprite('julien-plaster-head-v3', 43, 0.81, 9),
    ],
  },
  {
    id: 'tissue-case',
    objects: [sprite('ceramic-tissue-case-v2', 53, 0.48, 22)],
  },
  {
    id: 'tulips',
    objects: [sprite('pebble-tulip-vase-v1', 41, 0.58, 8)],
  },
];
const rightTop: DecorGroup[] = [
  {
    id: 'perfume',
    objects: [
      sprite('amber-perfume-bottle-v2', 20, 0.31, 7, 0.15),
      sprite('sage-perfume-bottle-v1', 27, 0.45, 3.6, 0.85),
      sprite('rose-perfume-bottle-v1', 19.5, 0.58, 4.2, 0.25),
      sprite('blue-perfume-bottle-v1', 23, 0.72, 5, 0.75),
    ],
  },
  {
    id: 'armillary',
    objects: [sprite('brass-armillary-v2', 41, 0.5, 11)],
  },
];
const leftBottom: DecorGroup[] = [
  { id: 'stones', objects: [signature('stones', 0.61)] },
  {
    id: 'stationery',
    objects: [signature('ink', 0.35), sprite('bookmark-tray-v2', 37, 0.68, 15)],
  },
  { id: 'magnifier', objects: [signature('magnifier', 0.39)] },
  { id: 'photo-album', objects: [signature('photoAlbum', 0.6)] },
];
const documentTray: DecorGroup = {
  id: 'document-tray',
  objects: [signature('documentTray', 0.44)],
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
      ? [...leftBottom, ...(compact ? [letters] : []), documentTray]
      : [...rightBottom, ...(compact ? [gears] : []), ...rightTop];

  return groups.flatMap(({ id, objects }, index) => {
    const row = rows[index];
    if (row.slots.length) return [];

    const remaining = objects.filter((object) => object.id !== activeSignature);
    const visible = remaining.length
      ? remaining
      : [signature('knitting', objects[0].at)];
    const scale = Math.min(1, (row.r - row.l) / 109);
    const shelfDepth = 1.9;
    const center = (at: number) => row.l + (row.r - row.l) * at;
    const halfArt = ({ artWidth }: ShelfObject) => (artWidth * scale) / 2;
    const left = Math.min(...visible.map((object) => center(object.at) - halfArt(object)));
    const right = Math.max(...visible.map((object) => center(object.at) + halfArt(object)));
    const margin = id === 'gears' ? 11 : 7;
    const towardEnd = side === 'left'
      ? Math.min(0, row.l + margin - left)
      : Math.max(0, row.r - margin - right);
    return [
      {
        id,
        objects: visible.map(({ id, src, w, h, foot, at, shadow, setback = 0 }) => {
          const cx = center(at) + towardEnd;
          const bottom = row.b - shelfDepth - setback;
          // The brass model rests on two separate feet.
          const contacts = id === 'gears'
            ? [43 / 512, 468.5 / 512].map((at) => ({
                x: cx + (at - 0.5) * w * scale,
                radius: 2.05 * scale,
              }))
            : [{ x: cx + 0.2, radius: shadow * scale }];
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

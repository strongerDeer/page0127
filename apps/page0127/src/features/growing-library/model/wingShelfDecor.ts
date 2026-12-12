import type { ShelfRow } from './shelfLayout';

const ASSET_ROOT = '/images/library-preview/props/wing-shelf';

// WebP sprites share a 256px canvas, a 208px long painted edge and a y=232 foot.
const CANVAS_TO_ART = 256 / 208;
const FOOT = 232 / 256;

type ShelfObject = {
  file: string;
  size: number;
  at: number;
  shadow: number;
};

const ornament: ShelfObject[] = [
  { file: 'brass-armillary-v1', size: 44, at: 0.31, shadow: 10 },
  { file: 'pebble-tulip-vase-v1', size: 47, at: 0.73, shadow: 9 },
];
const perfume: ShelfObject[] = [
  { file: 'amber-perfume-bottle-v2', size: 29, at: 0.16, shadow: 10 },
  { file: 'sage-perfume-bottle-v1', size: 39, at: 0.4, shadow: 4 },
  { file: 'rose-perfume-bottle-v1', size: 27, at: 0.61, shadow: 8 },
  { file: 'blue-perfume-bottle-v1', size: 36, at: 0.84, shadow: 7 },
];
const accessories: ShelfObject[] = [
  { file: 'ceramic-tissue-case-v2', size: 53, at: 0.31, shadow: 21 },
  { file: 'bookmark-tray-v2', size: 37, at: 0.77, shadow: 15 },
];
const casts: ShelfObject[] = [
  { file: 'agrippa-plaster-bust-v3', size: 43, at: 0.19, shadow: 9 },
  { file: 'venus-plaster-head-v3', size: 43, at: 0.5, shadow: 9 },
  { file: 'julien-plaster-head-v3', size: 43, at: 0.81, shadow: 9 },
];

/** Rows run bottom to top. Keep each group on its own shelf as the room grows. */
export const wingShelfDecor = (rows: readonly ShelfRow[]) => {
  if (rows.length < 5) return [];

  const groups = [
    { id: 'casts', row: rows[0], objects: casts, offset: -1 },
    { id: 'accessories', row: rows[1], objects: accessories, offset: 1.5 },
    { id: 'perfume', row: rows.at(-2)!, objects: perfume, offset: 1.2 },
    { id: 'ornament', row: rows.at(-1)!, objects: ornament, offset: 1.4 },
  ];

  return groups.flatMap(({ id, row, objects, offset }) => {
    if (row.slots.length) return [];

    const scale = Math.min(1, (row.r - row.l) / 109);
    const bottom = row.b + offset;
    return [
      {
        id,
        objects: objects.map(({ file, size, at, shadow }) => {
          const side = size * scale * CANVAS_TO_ART;
          const cx = row.l + (row.r - row.l) * at;
          return {
            file,
            cx,
            bottom,
            shadow: shadow * scale,
            part: {
              src: `${ASSET_ROOT}/${file}.webp`,
              x: cx - side / 2,
              y: bottom - side * FOOT,
              w: side,
              h: side,
            },
          };
        }),
      },
    ];
  });
};

import { sceneAssets, type ScenePart } from './sceneAssets';

const path = '/images/library-preview/furniture/walnut-v1';

export const walnutPropImages: Readonly<Partial<Record<string, string>>> = {
  'cat-house': `${path}/cat-house-detail-v2.webp`,
  desk: `${path}/desk-detail-v2.webp`,
  'desk-lamp': `${path}/desk-lamp.webp`,
  mug: `${path}/mug-detail-v1.webp`,
  plant: `${path}/plant-detail-v1.webp`,
  'print-olive': `${path}/print-olive-detail-v1.webp`,
};

export const walnutWinterTree = `${path}/winter-tree.webp`;
export const walnutWinterTreeContact = { x: 0.492, y: 1, radius: 0.199 };

const paintedBookcase = (theme: 'blue' | 'walnut'): ScenePart => ({
  src: `/images/library-preview/furniture/expanded/expanded-bookcase-${theme}-v1.webp`,
  x: -65,
  y: 204,
  w: 666,
  h: 492,
});

export const expandedBookcaseArtwork = {
  blue: paintedBookcase('blue'),
  brown: paintedBookcase('walnut'),
};

export const basicBookcaseArtwork = (walnut: boolean, rows: 1 | 2) =>
  `/images/library-preview/furniture/basic-bookcase-${walnut ? 'walnut' : 'blue'}-${rows}-v1.webp`;

// 새 그림의 책이 닿는 면을 기존 좌표에 맞춰 자른다.
// 아래 장과 위의 네 칸은 같은 좌우 경계를 쓴다.
const tower = (
  directory: string,
  side: 'left' | 'right',
  x: number,
  w: number
) => {
  const original = sceneAssets.cabinets[side];
  return {
    base: {
      ...original.base,
      src: `${directory}/${side}-base.webp`,
      x,
      w,
      y: 562,
      h: 134,
    },
    rows: original.rows.map((part, index) => ({
      ...part,
      src: `${directory}/${side}-${index + 1}.webp`,
      x,
      w,
    })),
  };
};

const bookcase = (directory: string) => ({
  cabinets: {
    left: tower(directory, 'left', 65, 132),
    right: tower(directory, 'right', 345, 128),
  },
  upper: {
    ...sceneAssets.upper,
    src: `${directory}/top.webp`,
    x: 65,
    w: 408,
  } satisfies ScenePart,
});

export const walnutBookcase = bookcase(path);
export const blueBookcase = bookcase(
  '/images/library-preview/furniture/blue-v2'
);

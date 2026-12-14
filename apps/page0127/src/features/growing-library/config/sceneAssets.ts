import type { AvatarHairColor, AvatarHairstyle } from '../model/roomAvatarLook';
import type { BackgroundSeason } from './backgrounds';

/**
 * 자라는 서재 장면의 그림 조각 — 위치·크기·접촉 그림자.
 *
 * 시안(page0127-library-workbench/assets/manifest.js, 2026-12-07)의 값을 그대로 옮겼다.
 * 그림 파일만 PNG → WebP 로 바꿔 public/images/library-preview/ 에 두었다(5.1MB → 0.6MB).
 *
 * - 좌표는 전부 540 × 960 장면(9:16) 기준이다. 화면 크기와 상관없이 SVG viewBox 가 맞춰 늘린다.
 * - 책장 단(rows)은 아래에서 위 순서다.
 * - 접촉 그림자 contacts 는 [가운데에서 x 이동, 바닥에서 y 이동, 가로 반지름, 세로 반지름, 불투명도].
 *   그림자를 그림 파일에 굽지 않고 따로 그리는 이유: 소품을 옮기거나 끄면 그림자도 같이 움직이고
 *   사라져야 해서다. 그림에 구워 두면 책상을 빼도 바닥에 그림자가 남는다.
 */

export type ShadowSurface = 'floor' | 'desk' | 'wall';

export type ScenePart = {
  id?: string;
  label?: string;
  src: string;
  x: number;
  y: number;
  w: number;
  h: number;
  shadow?: {
    surface: ShadowSurface;
    contacts: [number, number, number, number, number][];
  };
  defaultVisible?: boolean;
  /** 같은 그룹 소품은 하나만 켤 수 있다(책상 왼쪽 자리: 항아리 ↔ 조명) */
  exclusiveGroup?: string;
  /** 이 소품을 켜면 꺼지는 소품(독서대 ↔ 아이맥·키보드·마우스) */
  excludes?: string[];
};

export type SceneAnchor = Omit<ScenePart, 'src'>;

export type PropPart = ScenePart & { id: string; label: string };

export const TASTE_GLOBE = {
  src: '/images/library-preview/props/science-globe-v1.webp',
  heightMm: 250,
  aspect: 240 / 360,
} as const;

export const TASTE_LAPTOP = {
  src: '/images/library-preview/props/development-laptop-v1.webp',
  widthMm: 300,
  aspect: 288 / 192,
  deskOffset: 70,
} as const;

export const TASTE_WORLD_MAP = {
  src: '/images/library-preview/props/travel-world-map-v1.webp',
  aspect: 344 / 160,
  besideWindow: { cx: 409, top: 323, width: 86 },
  outerWall: { cx: 507, top: 335, width: 54 },
} as const;

export const BOOK_TOPIC_ASSETS = {
  'travel-postcards': {
    src: '/images/library-preview/props/topic-postcards-v1.webp',
    aspect: 320 / 230,
    size: 21,
    fallback: { cx: 245, bottom: 548, place: 'window' },
  },
  'astronomy-telescope': {
    src: '/images/library-preview/props/topic-telescope-v1.webp',
    aspect: 312 / 320,
    size: 32,
    fallback: { cx: 316, bottom: 548, place: 'window' },
  },
  'plants-pot': {
    src: '/images/library-preview/props/topic-plant-v1.webp',
    aspect: 290 / 320,
    size: 33,
    fallback: { cx: 423, bottom: 742, place: 'floor' },
  },
} as const;

const SHELF_TASTE_PATH = '/images/library-preview/props/taste';
export const SHELF_TASTE_ART = {
  candle: { src: `${SHELF_TASTE_PATH}/candle-v1.webp`, aspect: 58 / 320 },
  flowers: { src: `${SHELF_TASTE_PATH}/flowers-v1.webp`, aspect: 227 / 320 },
  frame: { src: `${SHELF_TASTE_PATH}/frame-v2.webp`, aspect: 281 / 320 },
  teapot: { src: `${SHELF_TASTE_PATH}/teapot-v1.webp`, aspect: 320 / 210 },
  flask: { src: `${SHELF_TASTE_PATH}/flask-v1.webp`, aspect: 220 / 320 },
  brushes: { src: `${SHELF_TASTE_PATH}/brushes-v1.webp`, aspect: 152 / 320 },
  'plaster-bust': {
    src: '/images/library-preview/props/wing-shelf/david-plaster-bust-v2.webp',
    aspect: 1,
    foot: 232 / 256,
  },
  trophy: { src: `${SHELF_TASTE_PATH}/trophy-v1.webp`, aspect: 320 / 249 },
  hourglass: { src: `${SHELF_TASTE_PATH}/hourglass-v1.webp`, aspect: 219 / 320 },
} as const;

export const ROOM_LOOK_ASSETS = {
  linenRug: '/images/library-preview/props/personality-rug-linen-v1.webp',
  gridRug: '/images/library-preview/props/personality-rug-grid-v1.webp',
  horizonPrint:
    '/images/library-preview/props/personality-print-horizon-v1.webp',
} as const;

const personalityProp = (id: string, w: number, h: number, version = 1, foot = 1) => ({
  id,
  src: `/images/library-preview/props/room-prop-${id}-v${version}.webp`,
  w,
  h,
  foot,
});

export const ROOM_SIGNATURE_PROPS = {
  cushion: personalityProp('cushion', 32, 23),
  novel: personalityProp('novel', 72, 50),
  stones: personalityProp('stones', 34, 15),
  gears: personalityProp('gears', 32, 32 * 366 / 512, 2, 364 / 366),
  photoAlbum: personalityProp('photo-album', 31, 26),
  magnifier: personalityProp('magnifier', 25, 22),
  bookend: personalityProp('bookend', 10, 27),
  timer: personalityProp('timer', 20, 23),
  ink: personalityProp('ink', 30, 22),
  documentTray: personalityProp('document-tray', 32, 32 * 286 / 512, 2, 284 / 286),
  knitting: personalityProp('knitting', 49, 35),
  letters: personalityProp('letters', 31, 31 * 248 / 512, 2, 246 / 248),
} as const;

export const PERSONALITY_ASSETS = {
  pencilCup: {
    src: '/images/library-preview/props/personality-pencil-cup-v1.webp',
    w: 22,
    h: 31,
  },
  cube: {
    src: '/images/library-preview/props/personality-cube-v1.webp',
    w: 18,
    h: 18,
  },
  authorPlate: {
    src: '/images/library-preview/props/personality-author-plate-v1.webp',
    aspect: 360 / 47,
  },
} as const;

export type AvatarGender = 'woman' | 'man';

export { type AvatarHairstyle } from '../model/roomAvatarLook';

// 의상에 칠해진 피부를 옷깃 선에서 걷어내고 머리 그림의 목만 보인다.
const COLLAR_EDGES: Record<AvatarGender, Record<BackgroundSeason, string>> = {
  man: {
    autumn: 'M0 355H301C316 358 336 363 354 363C373 363 394 358 409 355H660',
    winter: 'M0 354H301C314 358 334 364 354 364C374 364 397 357 409 354H660',
    spring: 'M0 355H300C318 358 331 361 354 361C376 361 391 358 409 355H660',
    summer: 'M0 368H297C317 373 331 378 354 378C378 378 392 373 414 368H660',
  },
  woman: {
    autumn: 'M0 376H306C320 379 336 384 353 384C371 384 389 380 407 376H660',
    winter: 'M0 358H307C320 363 337 367 353 367C370 367 389 363 401 358H660',
    spring: 'M0 380H309C322 383 339 388 353 388C372 388 390 383 404 380H660',
    summer: 'M0 383H303C318 388 335 393 353 393C373 393 393 388 409 383H660',
  },
};
const AVATAR_ART_BOUNDS = { x: 0, y: 0, w: 660, h: 1392 };

// 긴 생머리의 공통 프레임. 정수리 y118, 귀 중심 y254, 목 중심 x354.
const HAIR_FRAME = { x: 198, y: 56, w: 312, h: 472 };
const HEADPHONE_FRAME = { x: 247, y: 109, w: 214, h: 190 };

const REPAINTED_HEADS: Readonly<Partial<Record<string, string>>> = {
  'woman-blunt-bob-bleach-blonde': 'woman-blunt-bob-bleach-blonde-v5.webp',
  'man-buzz-natural-black': 'man-buzz-natural-black-v6.webp',
  'man-two-block-natural-black': 'man-two-block-natural-black-v5.webp',
};

export type AvatarLayer = {
  kind: 'hair' | 'outfit' | 'hair-ends' | 'headphones';
  part: ScenePart;
  clip?: { d: string; transform?: string };
};

const avatarClip = (d: string, { x, y, w, h }: SceneAnchor) => ({
  d,
  transform: `scale(${1 / w} ${1 / h}) translate(${-x} ${-y})`,
});

const avatarOverlay = (
  anchor: SceneAnchor,
  src: string,
  { x, y, w, h }: Omit<ScenePart, 'src'>
): ScenePart => ({
  src,
  x: anchor.x + (x / 660) * anchor.w,
  y: anchor.y + (y / 1392) * anchor.h,
  w: (w / 660) * anchor.w,
  h: (h / 1392) * anchor.h,
});

export const avatarLayersFor = (
  anchor: SceneAnchor,
  gender: AvatarGender,
  season: BackgroundSeason,
  hairstyle: AvatarHairstyle,
  hairColor: AvatarHairColor,
  headphones: boolean
): AvatarLayer[] => {
  const root = '/images/library-preview/avatar-layers';
  const hairKey = `${gender}-${hairstyle}-${hairColor}`;
  const hairFile = REPAINTED_HEADS[hairKey] ?? `hair-v4/${hairKey}.webp`;
  const hair: AvatarLayer = {
    kind: 'hair',
    part: avatarOverlay(
      anchor,
      `${root}/${hairFile}`,
      HAIR_FRAME
    ),
  };
  const outfit: AvatarLayer = {
    kind: 'outfit',
    part: { ...anchor, src: `${root}/${gender}-outfit-${season}-v1.webp` },
    clip: avatarClip(
      `${COLLAR_EDGES[gender][season]}V1392H0Z`,
      AVATAR_ART_BOUNDS
    ),
  };
  const layers =
    gender === 'woman' && (hairstyle === 'long' || hairstyle === 'waves')
      ? [outfit, hair]
      : [hair, outfit];

  // 옷깃 앞에는 머리카락 끝만 올리고 목은 옷깃 뒤에 둔다.
  if (hairstyle === 'pony') {
    layers.push({
      kind: 'hair-ends',
      part: hair.part,
      clip: avatarClip(
        'M320 341H388V406Q388 408 390 411V486H316V411Q319 408 320 405Z',
        HAIR_FRAME
      ),
    });
  } else if (gender === 'man' && hairstyle === 'long') {
    layers.push({
      kind: 'hair-ends',
      part: avatarOverlay(
        anchor,
        `${root}/hair-v4/man-long-${hairColor}-ends.webp`,
        HAIR_FRAME
      ),
    });
  }

  if (headphones) {
    layers.push({
      kind: 'headphones',
      part: avatarOverlay(
        anchor,
        `${root}/headphones-ivory-v1.webp`,
        HEADPHONE_FRAME
      ),
    });
  }

  return layers;
};

/** 아치형 독서등 그림(289 × 479)에서 갓 아랫면의 가운데와 폭 */
export const FLOOR_LAMP_SHADE = {
  x: 219.5 / 289,
  y: 138 / 479,
  width: 133 / 289,
} as const;

/** chair.webp 원본 좌표에서 아바타 앞을 가리는 등받이와 좌판 */
export const CHAIR_FOREGROUND = {
  width: 328,
  height: 538,
  // 등받이부터 좌판까지 옆 프레임은 앞에 두고, 가운데 틈만 아바타 뒤에 그린다.
  front: 'M0 0H328V272H0Z',
  opening: {
    woman:
      'M55 150H276V221 C253 221 239 227 205 227 C187 227 175 224 164 224 C152 224 143 227 125 227 C94 227 78 221 55 221Z',
    man: 'M59 150H280V213 C255 213 242 218 209 218 C191 218 182 215 170 215 C157 215 149 219 129 219 C99 219 81 213 59 213Z',
  },
} as const;

/** 투명 여백을 제외한 받침 중심과 바닥선. 값은 원본 이미지 폭·높이 기준 비율이다. */
export const SEASON_FLOOR_PROPS = {
  spring: {
    id: 'season-spring',
    src: '/images/library-preview/props/spring-cherry-blossoms-v2.webp',
    w: 82.1,
    h: 120,
    contact: { x: 0.467, y: 477 / 481, radius: 0.129 },
  },
  summer: {
    id: 'season-summer',
    src: '/images/library-preview/props/summer-standing-fan-v2.webp',
    w: 84.5,
    h: 162,
    contact: { x: 0.508, y: 481 / 485, radius: 0.243 },
  },
  autumn: {
    id: 'season-autumn',
    src: '/images/library-preview/props/autumn-leaf-basket-v2.webp',
    w: 67.5,
    h: 65,
    contact: { x: 0.49, y: 339 / 343, radius: 0.218 },
  },
  winter: {
    id: 'season-winter',
    src: '/images/library-preview/props/winter-christmas-tree-v3.webp',
    w: 137.7,
    h: 200,
    contact: { x: 0.504, y: 484 / 488, radius: 0.186 },
  },
} satisfies Record<
  BackgroundSeason,
  Pick<ScenePart, 'id' | 'src' | 'w' | 'h'> & {
    contact: { x: number; y: number; radius: number };
  }
>;

export const CHAIR_BLANKET = {
  src: '/images/library-preview/props/winter-chair-blanket-v3.webp',
  width: 382,
  height: 380,
  // 말린 왼쪽 끝에서 봉이 보이고, 앞면 천 아래부터 봉이 가려진다.
  foldOpening: 'M0 17H39C48 18 55 25 57 35C59 45 58 53 54 59H0Z',
} as const;

type SceneAssets = {
  avatars: Record<AvatarGender, SceneAnchor>;
  room: ScenePart;
  cabinets: Record<'left' | 'right', { base: ScenePart; rows: ScenePart[] }>;
  upper: ScenePart;
  plank: ScenePart;
  props: PropPart[];
};

export const sceneAssets: SceneAssets = {
  avatars: {
    woman: {
      x: 215,
      y: 512,
      w: 110,
      h: 232,
      id: 'avatar',
      shadow: {
        surface: 'floor',
        contacts: [[0, -19, 14, 3.3, 0.41]],
      },
    },
    man: {
      x: 215,
      y: 512,
      w: 110,
      h: 232,
      id: 'avatar',
      shadow: {
        surface: 'floor',
        contacts: [[0, -19, 14, 3.3, 0.41]],
      },
    },
  },
  room: {
    src: '/images/library-preview/room-skirt-3x.webp',
    x: 0,
    y: 0,
    w: 540,
    h: 960,
  },
  cabinets: {
    left: {
      base: {
        src: '/images/library-preview/props/built-in-base-3x.webp',
        x: 63.5,
        y: 561.6,
        w: 128,
        h: 134.4,
        id: 'storage-left',
        shadow: {
          surface: 'floor',
          contacts: [[1, -0.65, 70.4, 3.2, 0.45]],
        },
      },
      rows: [
        {
          src: '/images/library-preview/shelf-left-1-3x.webp',
          x: 60,
          y: 488,
          w: 133,
          h: 74,
        },
        {
          src: '/images/library-preview/shelf-left-2-3x.webp',
          x: 60,
          y: 422,
          w: 133,
          h: 66,
        },
        {
          src: '/images/library-preview/shelf-left-3-3x.webp',
          x: 60,
          y: 356,
          w: 133,
          h: 66,
        },
        {
          src: '/images/library-preview/shelf-left-4-3x.webp',
          x: 60,
          y: 282,
          w: 133,
          h: 74,
        },
      ],
    },
    right: {
      base: {
        src: '/images/library-preview/props/built-in-base-3x.webp',
        x: 347.5,
        y: 561.6,
        w: 126.5,
        h: 134.4,
        id: 'storage-right',
        shadow: {
          surface: 'floor',
          contacts: [[1, -0.65, 69.575, 3.2, 0.45]],
        },
      },
      rows: [
        {
          src: '/images/library-preview/shelf-right-1-3x.webp',
          x: 347,
          y: 488,
          w: 130,
          h: 74,
        },
        {
          src: '/images/library-preview/shelf-right-2-3x.webp',
          x: 347,
          y: 422,
          w: 130,
          h: 66,
        },
        {
          src: '/images/library-preview/shelf-right-3-3x.webp',
          x: 347,
          y: 356,
          w: 130,
          h: 66,
        },
        {
          src: '/images/library-preview/shelf-right-4-3x.webp',
          x: 347,
          y: 282,
          w: 130,
          h: 74,
        },
      ],
    },
  },
  upper: {
    src: '/images/library-preview/shelves-top-3x.webp',
    x: 60,
    y: 204,
    w: 417,
    h: 78,
  },
  plank: {
    src: '/images/library-preview/plank.jpg',
    x: 0,
    y: 0,
    w: 70,
    h: 8,
  },
  props: [
    {
      id: 'rug',
      label: '러그',
      src: '/images/library-preview/props/rug.webp',
      x: 108,
      y: 695,
      w: 324,
      h: 82,
      shadow: {
        surface: 'floor',
        contacts: [[0, -1.05, 168, 4.4, 0.47]],
      },
    },
    // HJ 가 GPT 로 만든 액자(2026-12-07). 파란 반원 액자는 원근이 어색해 뺐다(HJ 12/8)
    {
      id: 'print-olive',
      label: '액자(올리브)',
      src: '/images/library-preview/props/print-olive.webp',
      x: 485,
      y: 392,
      w: 50,
      h: 63,
      shadow: {
        surface: 'wall',
        contacts: [[2, 0.6, 24, 3.2, 0.4]],
      },
      exclusiveGroup: 'wall-frame',
    },
    // 받침은 이젤과 책상 사이에 두고 책상등 대신 사용한다.
    {
      id: 'floor-lamp',
      label: '플로어 램프 (책상등 대신)',
      excludes: ['desk-lamp'],
      src: '/images/library-preview/props/floor-lamp-arched-v2.webp',
      x: 118,
      y: 484.8,
      w: 131,
      h: 217,
      shadow: {
        surface: 'floor',
        contacts: [[-34, -1.8, 27, 3.2, 0.5]],
      },
      defaultVisible: false,
    },
    {
      id: 'desk',
      label: '책상',
      src: '/images/library-preview/furniture/blue-v2/desk-detail-v1.webp',
      x: 142.5,
      y: 598,
      w: 260,
      h: 110,
      shadow: {
        surface: 'floor',
        contacts: [
          [-99.3, -11.5, 7.8, 2.8, 0.39],
          [104.5, -11.5, 7.8, 2.8, 0.39],
          [-115, -1, 11.2, 3.5, 0.56],
          [120.2, -1, 11.2, 3.5, 0.56],
        ],
      },
    },
    {
      id: 'computer',
      label: '아이맥',
      src: '/images/library-preview/props/imac-24.webp',
      x: 230,
      y: 524.7071297989031,
      w: 91,
      h: 76.6928702010969,
      shadow: {
        surface: 'desk',
        contacts: [[2, 0, 17.2, 1.65, 0.55]],
      },
    },
    {
      id: 'keyboard',
      label: '키보드',
      x: 239,
      y: 601.6,
      w: 61,
      h: 5.8,
      shadow: {
        surface: 'desk',
        contacts: [[1, -0.08, 31, 0.95, 0.44]],
      },
      src: '/images/library-preview/props/keyboard.webp',
    },
    {
      id: 'mouse',
      label: '마우스',
      x: 306.5,
      y: 603.2,
      w: 13.2,
      h: 4.15,
      shadow: {
        surface: 'desk',
        contacts: [[0.7, 0, 7.1, 1, 0.51]],
      },
      src: '/images/library-preview/props/mouse.webp',
    },
    {
      id: 'reading-stand',
      label: '독서대',
      x: 238.8,
      w: 72,
      defaultVisible: false,
      excludes: ['computer', 'keyboard', 'mouse'],
      shadow: {
        surface: 'desk',
        contacts: [[1.7, -0.12, 24.9, 1.6, 0.57]],
      },
      src: '/images/library-preview/props/reading-stand.webp',
      y: 555.4,
      h: 50,
    },
    {
      id: 'vase',
      label: '항아리',
      src: '/images/library-preview/props/vase.webp',
      x: 185,
      y: 564.4,
      w: 23,
      h: 31.4,
      defaultVisible: false,
    },
    {
      id: 'desk-lamp',
      label: '책상 라이트바',
      x: 182.5,
      y: 548.7,
      w: 35,
      h: 56.7,
      exclusiveGroup: 'desk-left',
      shadow: {
        surface: 'desk',
        contacts: [[1.4, 0, 13.2, 1.65, 0.57]],
      },
      src: '/images/library-preview/props/desk-lamp.webp',
    },
    // 책상 왼쪽에 두는 라디오
    {
      id: 'radio',
      label: '라디오',
      src: '/images/library-preview/props/radio.webp',
      x: 179,
      y: 586.6,
      w: 30,
      h: 18.2,
      shadow: {
        surface: 'desk',
        contacts: [[0, -0.3, 14, 1.6, 0.6]],
      },
      defaultVisible: false,
      exclusiveGroup: 'desk-left',
    },
    {
      id: 'mug',
      label: '파란 컵',
      src: '/images/library-preview/props/mug.webp',
      // 실제 비율로 0.75배(HJ 12/8 "컵이 너무 큰가") — 손잡이 포함 약 12cm, 책 길이(약 22cm)와 맞춘다
      x: 344,
      y: 588.25,
      w: 18,
      h: 17.25,
      shadow: {
        surface: 'desk',
        contacts: [[0.45, -0.1, 8.7, 1.7, 0.95]],
      },
    },
    {
      id: 'plant',
      label: '화분',
      src: '/images/library-preview/furniture/blue-v2/plant-detail-v1.webp',
      x: 463,
      y: 544,
      w: 69,
      h: 162,
      shadow: {
        surface: 'floor',
        contacts: [[5, -1, 28, 6.2, 0.63]],
      },
    },
    {
      id: 'chair',
      label: '의자',
      src: '/images/library-preview/props/chair.webp',
      x: 234,
      y: 609,
      w: 81,
      h: 134,
      shadow: {
        surface: 'floor',
        contacts: [[2, -1, 44, 4.5, 0.57]],
      },
    },
    {
      id: 'cat-house',
      label: '고양이집',
      x: 168,
      w: 62,
      defaultVisible: false,
      shadow: {
        surface: 'floor',
        contacts: [[2, -0.6, 34, 4.4, 0.58]],
      },
      src: '/images/library-preview/furniture/blue-v2/cat-house-detail-v1.webp',
      y: 674.3,
      h: 46.7,
    },
    {
      id: 'cat',
      label: '고양이',
      x: 137,
      y: 712,
      w: 68,
      h: 36,
      shadow: {
        surface: 'floor',
        contacts: [[3, -1.6, 37, 5.6, 0.56]],
      },
      src: '/images/library-preview/props/cat-sleep-v2.webp',
    },
  ],
};

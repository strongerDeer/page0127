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

export type PropPart = ScenePart & { id: string; label: string };

type SceneAssets = {
  avatars: Record<'woman' | 'man', ScenePart>;
  room: ScenePart;
  cabinets: Record<'left' | 'right', { base: ScenePart; rows: ScenePart[] }>;
  upper: ScenePart;
  plank: ScenePart;
  props: PropPart[];
};

export const sceneAssets: SceneAssets = {
  avatars: {
    woman: {
      src: '/images/library-preview/avatar-woman.webp',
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
      src: '/images/library-preview/avatar-man.webp',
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
    src: '/images/library-preview/room-skirt.webp',
    x: 0,
    y: 0,
    w: 540,
    h: 960,
  },
  cabinets: {
    left: {
      base: {
        src: '/images/library-preview/props/built-in-base.webp',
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
          src: '/images/library-preview/shelf-left-1.webp',
          x: 60,
          y: 488,
          w: 133,
          h: 74,
        },
        {
          src: '/images/library-preview/shelf-left-2.webp',
          x: 60,
          y: 422,
          w: 133,
          h: 66,
        },
        {
          src: '/images/library-preview/shelf-left-3.webp',
          x: 60,
          y: 356,
          w: 133,
          h: 66,
        },
        {
          src: '/images/library-preview/shelf-left-4.webp',
          x: 60,
          y: 282,
          w: 133,
          h: 74,
        },
      ],
    },
    right: {
      base: {
        src: '/images/library-preview/props/built-in-base.webp',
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
          src: '/images/library-preview/shelf-right-1.webp',
          x: 347,
          y: 488,
          w: 130,
          h: 74,
        },
        {
          src: '/images/library-preview/shelf-right-2.webp',
          x: 347,
          y: 422,
          w: 130,
          h: 66,
        },
        {
          src: '/images/library-preview/shelf-right-3.webp',
          x: 347,
          y: 356,
          w: 130,
          h: 66,
        },
        {
          src: '/images/library-preview/shelf-right-4.webp',
          x: 347,
          y: 282,
          w: 130,
          h: 74,
        },
      ],
    },
  },
  upper: {
    src: '/images/library-preview/shelves-top.webp',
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
    {
      id: 'print',
      label: '액자(파란 반원)',
      src: '/images/library-preview/props/print.webp',
      x: 489,
      y: 353,
      w: 41,
      h: 155,
      shadow: {
        surface: 'wall',
        contacts: [[2, 0.6, 20, 3.4, 0.42]],
      },
      exclusiveGroup: 'wall-frame',
    },
    // HJ 가 GPT 로 만든 소품(2026-12-07) — 같은 벽 자리에 거는 다른 액자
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
      defaultVisible: false,
      exclusiveGroup: 'wall-frame',
    },
    // HJ GPT 소품(2026-12-07) — 고양이집과 책상 사이 바닥에 서는 조명. 밤엔 갓 아래가 빛난다
    {
      id: 'floor-lamp',
      label: '플로어 램프',
      src: '/images/library-preview/props/floor-lamp.webp',
      x: 106,
      y: 556,
      w: 22,
      h: 150,
      shadow: {
        surface: 'floor',
        contacts: [[0, -1.2, 12, 2.4, 0.5]],
      },
      defaultVisible: false,
    },
    {
      id: 'desk',
      label: '책상',
      src: '/images/library-preview/props/desk.webp',
      x: 156,
      y: 598,
      w: 233,
      h: 110,
      shadow: {
        surface: 'floor',
        contacts: [
          [-88.98, -11.5, 7, 2.8, 0.39],
          [93.67, -11.5, 7, 2.8, 0.39],
          [-103.04, -1, 10, 3.5, 0.56],
          [107.72, -1, 10, 3.5, 0.56],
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
      x: 235.8,
      w: 78,
      defaultVisible: false,
      excludes: ['computer', 'keyboard', 'mouse'],
      shadow: {
        surface: 'desk',
        contacts: [[1.8, -0.12, 27, 1.6, 0.57]],
      },
      src: '/images/library-preview/props/reading-stand.webp',
      y: 551.1999999999999,
      h: 54.2,
    },
    {
      id: 'vase',
      label: '항아리',
      src: '/images/library-preview/props/vase.webp',
      x: 185,
      y: 564.4,
      w: 30,
      h: 41,
      shadow: {
        surface: 'desk',
        contacts: [[2, -0.15, 12.8, 2.15, 0.59]],
      },
      exclusiveGroup: 'desk-left',
    },
    {
      id: 'desk-lamp',
      label: '책상 조명',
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
    // HJ GPT 소품(2026-12-07) — 책상 왼쪽 자리(조명·항아리와 셋 중 하나)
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
      x: 341,
      y: 582.5,
      w: 24,
      h: 23,
      shadow: {
        surface: 'desk',
        contacts: [[0.6, -0.1, 11.6, 2.3, 0.95]],
      },
    },
    {
      id: 'plant',
      label: '화분',
      src: '/images/library-preview/props/plant.webp',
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
      x: 26,
      w: 76,
      defaultVisible: false,
      shadow: {
        surface: 'floor',
        contacts: [[2.5, -0.6, 42, 5.3, 0.58]],
      },
      src: '/images/library-preview/props/cat-house.webp',
      y: 656.8,
      h: 57.2,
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
      src: '/images/library-preview/props/cat.webp',
    },
  ],
};

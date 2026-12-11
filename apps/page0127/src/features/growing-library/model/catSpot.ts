import type { TimeOfDay } from './timeOfDay';

/**
 * 고양이 자리·자세 — 시간대마다 고양이가 다른 곳에서 다른 모습으로 있다(HJ, 2026-12-07).
 *
 * 자리는 "발 닿는 곳"(가운데 x, 바닥 y)으로 적는다. 자세마다 그림 높이가 달라서
 * 왼쪽 위 기준으로 적으면 자세를 바꿀 때마다 고양이가 바닥에서 뜨거나 묻힌다.
 * depth: 화면 아래(앞)일수록 크게, 위(뒤)일수록 작게 — 바닥 원근을 흉내 낸다.
 */
export type CatPose = 'sleep' | 'sit' | 'stretch' | 'groom' | 'gaze';

const PROPS_DIR = '/images/library-preview/props';

export const CAT_APPEARANCES = [
  { id: 'cheese', label: '치즈' },
  { id: 'black', label: '블랙' },
  { id: 'mackerel', label: '고등어' },
  { id: 'persian', label: '흰 페르시안' },
  { id: 'calico', label: '삼색' },
] as const;

export type CatAppearance = (typeof CAT_APPEARANCES)[number]['id'];

const catArtwork = (appearance: CatAppearance) =>
  appearance === 'mackerel' ? 'cheese' : appearance;

/** 자세별 그림과 기본 크기(depth 1 일 때, 장면 좌표) */
const CAT_POSES: Record<
  Exclude<CatPose, 'gaze'>,
  { src: string; w: number; h: number }
> = {
  sleep: { src: `${PROPS_DIR}/cat-sleep-v2.webp`, w: 56, h: 30 },
  sit: { src: `${PROPS_DIR}/cat-sit-v2.webp`, w: 36, h: 60 },
  stretch: { src: `${PROPS_DIR}/cat-stretch-v2.webp`, w: 64, h: 57 },
  groom: { src: `${PROPS_DIR}/cat-groom-v2.webp`, w: 44, h: 52 },
};

const REDRAWN_POSES = {
  persian: {
    sit: [37, 43],
    groom: [45, 46],
    stretch: [60, 41],
    sleep: [49, 30],
  },
  calico: {
    sit: [34, 46],
    groom: [42, 48],
    stretch: [63, 40],
    sleep: [48, 29],
  },
} as const;

const GAZE_SIZE = {
  cheese: [33, 44],
  black: [31, 44],
  persian: [37, 45],
  calico: [32, 44],
} as const;

const poseArt = (pose: CatPose, appearance: CatAppearance) => {
  const artwork = catArtwork(appearance);
  if (pose === 'gaze') {
    const [w, h] = GAZE_SIZE[artwork];
    return { src: `${PROPS_DIR}/cat-${artwork}-gaze-v2.webp`, w, h };
  }
  if (artwork === 'persian' || artwork === 'calico') {
    const [w, h] = REDRAWN_POSES[artwork][pose];
    return { src: `${PROPS_DIR}/cat-${artwork}-${pose}-v2.webp`, w, h };
  }
  const original = CAT_POSES[pose];
  return artwork === 'cheese'
    ? original
    : { ...original, src: `${PROPS_DIR}/cat-black-${pose}-v1.webp` };
};

export type CatSpot = {
  pose: CatPose;
  /** 발 닿는 곳의 가운데 x */
  cx: number;
  /** 발 닿는 바닥 y */
  bottom: number;
  depth: number;
  /** 좌우 뒤집기 — 바라보는 방향 */
  flip: boolean;
  /** 캡션·접근성용 한 줄 */
  label: string;
};

export const CAT_SPOTS: Record<TimeOfDay, CatSpot> = {
  // 새벽: 고양이집에서 막 나와 기지개
  dawn: {
    pose: 'stretch',
    cx: 196,
    bottom: 740,
    depth: 0.82,
    flip: false,
    label: '고양이집 앞에서 기지개를 켜요',
  },
  // 낮: 창으로 든 햇빛 무늬 위에서 낮잠
  day: {
    pose: 'sleep',
    cx: 81,
    bottom: 849,
    depth: 1.2,
    flip: false,
    label: '햇볕 드는 바닥에서 낮잠 자요',
  },
  // 저녁: 러그 위에서 그루밍
  dusk: {
    pose: 'groom',
    cx: 171,
    bottom: 748,
    depth: 1,
    flip: false,
    label: '러그 위에서 그루밍해요',
  },
  // 밤: 의자 오른쪽에서 아바타를 향해 올려다본다.
  night: {
    pose: 'gaze',
    cx: 358,
    bottom: 758,
    depth: 1.05,
    flip: true,
    label: '의자 옆에서 주인을 올려다봐요',
  },
};

export const WINDOW_CAT_SPOT: CatSpot = {
  pose: 'sit',
  cx: 221,
  bottom: 548,
  depth: 0.85,
  flip: false,
  label: '창턱에 앉아 있어요',
};

export const CAT_ENTRY_SPOT: CatSpot = {
  pose: 'sit',
  cx: 148,
  bottom: 772,
  depth: 0.97,
  flip: false,
  label: '방 안에 들어왔어요',
};

/** 장면에 놓을 자리(왼쪽 위·크기·그림) */
export const catPlacement = (
  spot: CatSpot,
  appearance: CatAppearance = 'cheese'
) => {
  const pose = poseArt(spot.pose, appearance);
  const w = pose.w * spot.depth;
  const h = pose.h * spot.depth;
  return {
    src: pose.src,
    x: spot.cx - w / 2,
    y: spot.bottom - h,
    w,
    h,
    flip: spot.flip,
  };
};

/**
 * 시간대별로 고양이가 나타나는 자리와 자세.
 * 첫 자리는 그 시간대 대표 자리(CAT_SPOTS), 나머지는 일정 간격으로 번갈아 나타나는 곳.
 */
const spot = (
  pose: CatPose,
  cx: number,
  bottom: number,
  depth: number,
  flip: boolean,
  label: string
): CatSpot => ({ pose, cx, bottom, depth, flip, label });

export const CAT_ROAMS: Record<TimeOfDay, CatSpot[]> = {
  dawn: [
    CAT_SPOTS.dawn,
    spot('sit', 370, 728, 0.9, true, '창가 아래 앉아 밖을 봐요'),
    spot('groom', 200, 760, 1.05, false, '러그 위에서 세수해요'),
  ],
  day: [
    CAT_SPOTS.day,
    spot('stretch', 300, 821, 1.15, false, '햇볕 속에서 기지개를 켜요'),
    // 바닥 책 더미(cx 420) 와 화분을 피해 책상 오른쪽 옆에 앉는다(HJ 12/8 겹침)
    spot('sit', 372, 716, 0.95, true, '책상 옆에 앉아 있어요'),
    spot('groom', 396, 861, 1.15, true, '오른쪽 바닥에서 세수해요'),
  ],
  dusk: [
    CAT_SPOTS.dusk,
    spot('sit', 150, 740, 0.88, false, '고양이집 옆에 앉아 있어요'),
    spot('sleep', 330, 790, 1.1, true, '노을빛 바닥에서 졸아요'),
  ],
  night: [
    CAT_SPOTS.night,
    spot('sleep', 193, 749, 0.86, false, '고양이집 앞에서 자요'),
    spot('groom', 250, 820, 1.05, false, '러그 앞에서 그루밍해요'),
    spot('stretch', 116, 807, 1.1, false, '러그 왼쪽에서 기지개를 켜요'),
  ],
};

/** 몇 초마다 자리를 옮기나 */
export const CAT_ROAM_SECONDS = 20;

import type { TimeOfDay } from './timeOfDay';

/**
 * 고양이 자리·자세 — 시간대마다 고양이가 다른 곳에서 다른 모습으로 있다(HJ, 2026-12-07).
 * 자세 그림은 재미나이로 받았다(앉기·기지개·그루밍, 2026-12-07). 자는 모습은 원래 그림.
 *
 * 자리는 "발 닿는 곳"(가운데 x, 바닥 y)으로 적는다. 자세마다 그림 높이가 달라서
 * 왼쪽 위 기준으로 적으면 자세를 바꿀 때마다 고양이가 바닥에서 뜨거나 묻힌다.
 * depth: 화면 아래(앞)일수록 크게, 위(뒤)일수록 작게 — 바닥 원근을 흉내 낸다.
 */
export type CatPose = 'sleep' | 'sit' | 'stretch' | 'groom';

const PROPS_DIR = '/images/library-preview/props';

/** 자세별 그림과 기본 크기(depth 1 일 때, 장면 좌표) */
export const CAT_POSES: Record<CatPose, { src: string; w: number; h: number }> =
  {
    sleep: { src: `${PROPS_DIR}/cat.webp`, w: 68, h: 36 },
    sit: { src: `${PROPS_DIR}/cat-sit.webp`, w: 36, h: 60 },
    stretch: { src: `${PROPS_DIR}/cat-stretch.webp`, w: 64, h: 70 },
    groom: { src: `${PROPS_DIR}/cat-groom.webp`, w: 44, h: 52 },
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
    cx: 128,
    bottom: 721,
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
  // 밤: 의자 옆에 앉아 사람을 올려다본다(그림은 오른쪽을 봐서 뒤집는다)
  night: {
    pose: 'sit',
    cx: 350,
    bottom: 758,
    depth: 1.05,
    flip: true,
    label: '의자 옆에 앉아 곁을 지켜요',
  },
};

/** 장면에 놓을 자리(왼쪽 위·크기·그림) */
export const catPlacement = (spot: CatSpot) => {
  const pose = CAT_POSES[spot.pose];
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
 * 고양이 산책(HJ, 2026-12-07 "고양이도 다양하게 움직이고") — 한 시간대 안에서도 몇십 초마다 자리를 옮긴다.
 * 첫 자리는 그 시간대 대표 자리(CAT_SPOTS), 나머지는 그 시간에 어울리는 곳.
 * 걷는 그림이 아직 없어서 옮길 때는 서서히 나타난다(걷기 그림 4장이 오면 걸어가게 바꾼다).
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
    spot('sit', 300, 712, 0.9, true, '창가 아래 앉아 밖을 봐요'),
    spot('groom', 200, 760, 1.05, false, '러그 위에서 세수해요'),
  ],
  day: [
    CAT_SPOTS.day,
    spot('stretch', 300, 800, 1.15, false, '햇볕 속에서 기지개를 켜요'),
    // 바닥 책 더미(cx 420) 와 화분을 피해 책상 오른쪽 옆에 앉는다(HJ 12/8 겹침)
    spot('sit', 372, 716, 0.95, true, '책상 옆에 앉아 있어요'),
  ],
  dusk: [
    CAT_SPOTS.dusk,
    spot('sit', 118, 722, 0.88, false, '고양이집 옆에 앉아 있어요'),
    spot('sleep', 330, 790, 1.1, true, '노을빛 바닥에서 졸아요'),
  ],
  night: [
    CAT_SPOTS.night,
    spot('sleep', 128, 722, 0.82, false, '고양이집 앞에서 자요'),
    spot('groom', 250, 770, 1.05, false, '러그 위에서 그루밍해요'),
  ],
};

/** 몇 초마다 자리를 옮기나 */
export const CAT_ROAM_SECONDS = 20;

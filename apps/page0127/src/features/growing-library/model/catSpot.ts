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
export const CAT_POSES: Record<
  CatPose,
  { src: string; w: number; h: number }
> = {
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

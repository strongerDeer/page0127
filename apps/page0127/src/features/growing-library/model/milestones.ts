import type { CatAppearance } from './catSpot';
import type { PropVisibility } from './props';

const ART = '/images/library-preview/props';

export const ROOM_REWARD_LOCATIONS = {
  rug: '책상과 의자 아래',
  'desk-left': '책상 왼쪽',
  mug: '책상 위',
  plant: '책장 오른쪽 바닥',
  vase: '선반이나 책상의 여유 공간',
  'wall-frame': '오른쪽 벽',
  'cat-house': '책상 아래 왼쪽',
  cat: '러그와 바닥',
} as const;

export type RoomRewardSlot = keyof typeof ROOM_REWARD_LOCATIONS;

export type RoomRewardFinish = {
  grayscale?: boolean;
  sepia?: number;
  hue?: number;
  saturation: number;
  brightness: number;
};

export type RoomReward = {
  id: string;
  prop: string;
  name: string;
  count: number;
  slot: RoomRewardSlot;
  src?: string;
  finish?: RoomRewardFinish;
  cat?: CatAppearance;
};

export const ROOM_REWARDS: readonly RoomReward[] = [
  { id: 'rug', prop: 'rug', count: 1, name: '기본 러그', slot: 'rug' },
  {
    id: 'desk-lamp',
    prop: 'desk-lamp',
    count: 3,
    name: '책상 라이트바',
    slot: 'desk-left',
  },
  { id: 'mug', prop: 'mug', count: 5, name: '기본 머그', slot: 'mug' },
  { id: 'plant', prop: 'plant', count: 10, name: '큰 화분', slot: 'plant' },
  {
    id: 'mug-cream',
    prop: 'mug',
    count: 15,
    name: '크림 머그',
    slot: 'mug',
    finish: { grayscale: true, sepia: 0.38, saturation: 0.6, brightness: 2.5 },
  },
  {
    id: 'print-olive',
    prop: 'print-olive',
    count: 20,
    name: '올리브 액자',
    slot: 'wall-frame',
  },
  {
    id: 'rug-oat-border',
    prop: 'rug',
    count: 25,
    name: '오트 테두리 러그',
    slot: 'rug',
    src: `${ART}/room-rug-oat-border-v1.webp`,
  },
  {
    id: 'cat-house',
    prop: 'cat-house',
    count: 30,
    name: '고양이집',
    slot: 'cat-house',
  },
  {
    id: 'lamp-ivory',
    prop: 'desk-lamp',
    count: 35,
    name: '아이보리 라이트바',
    slot: 'desk-left',
    finish: {
      grayscale: true,
      sepia: 0.24,
      saturation: 0.65,
      brightness: 1.06,
    },
  },
  {
    id: 'frame-horizon',
    prop: 'print-olive',
    count: 40,
    name: '수평선 액자',
    slot: 'wall-frame',
    src: `${ART}/personality-print-horizon-v1.webp`,
  },
  {
    id: 'cat-house-dark',
    prop: 'cat-house',
    count: 45,
    name: '월넛 고양이집',
    slot: 'cat-house',
    finish: { saturation: 0.8, brightness: 0.73 },
  },
  { id: 'cat', prop: 'cat', count: 50, name: '치즈 고양이', slot: 'cat' },
  {
    id: 'mug-sage',
    prop: 'mug',
    count: 55,
    name: '세이지 머그',
    slot: 'mug',
    finish: { hue: 265, saturation: 0.31, brightness: 1.43 },
  },
  {
    id: 'rug-navy',
    prop: 'rug',
    count: 60,
    name: '네이비 핀스트라이프 러그',
    slot: 'rug',
    src: `${ART}/room-rug-navy-pinstripe-v1.webp`,
  },
  {
    id: 'frame-garden',
    prop: 'print-olive',
    count: 65,
    name: '정원 액자',
    slot: 'wall-frame',
    src: `${ART}/room-frame-kindness-v1.webp`,
  },
  {
    id: 'lamp-leaf',
    prop: 'desk-lamp',
    count: 70,
    name: '올리브 라이트바',
    slot: 'desk-left',
    finish: {
      grayscale: true,
      sepia: 0.8,
      hue: 36,
      saturation: 0.57,
      brightness: 0.93,
    },
  },
  {
    id: 'rug-cream',
    prop: 'rug',
    count: 75,
    name: '크림 러그',
    slot: 'rug',
    src: `${ART}/room-rug-cream-v1.webp`,
  },
  {
    id: 'mug-rose',
    prop: 'mug',
    count: 80,
    name: '로즈 머그',
    slot: 'mug',
    finish: { hue: 125, saturation: 0.33, brightness: 1.51 },
  },
  {
    id: 'rug-coral',
    prop: 'rug',
    count: 85,
    name: '코랄 테두리 러그',
    slot: 'rug',
    src: `${ART}/room-rug-coral-border-v1.webp`,
  },
  {
    id: 'cat-black',
    prop: 'cat',
    count: 90,
    name: '검은 고양이',
    slot: 'cat',
    cat: 'black',
    src: `${ART}/cat-black-sit-v1.webp`,
  },
  {
    id: 'cat-calico',
    prop: 'cat',
    count: 95,
    name: '삼색 고양이',
    slot: 'cat',
    cat: 'calico',
    src: `${ART}/cat-calico-sit-v2.webp`,
  },
  { id: 'vase', prop: 'vase', count: 100, name: '항아리', slot: 'vase' },
];

export const PROP_MILESTONES = ROOM_REWARDS.filter(
  ({ id, prop }) => id === prop
);
const FIRST_RELEASE_REWARD_IDS = [
  'rug', 'desk-lamp', 'mug', 'plant', 'print-olive', 'cat-house', 'cat',
];
export const FIRST_RELEASE_ROOM_REWARDS = PROP_MILESTONES.filter(
  ({ id }) => FIRST_RELEASE_REWARD_IDS.includes(id)
);

export const roomReward = (id: string) =>
  ROOM_REWARDS.find((reward) => reward.id === id);

/** 이 기본 소품이 열리는 권수(목록에 없으면 0 = 처음부터) */
export const unlockCount = (id: string): number =>
  PROP_MILESTONES.find((milestone) => milestone.id === id)?.count ?? 0;

export const isUnlocked = (id: string, books: number): boolean =>
  books >= unlockCount(id);

/** 변형 보상은 같은 소품의 기존 배치를 잠그지 않는다. */
export const lockedProps = (books: number): PropVisibility =>
  Object.fromEntries(
    PROP_MILESTONES.filter((milestone) => books < milestone.count).map(
      (milestone) => [milestone.id, false]
    )
  );

export const nextMilestone = (
  books: number,
  alreadyUnlocked: readonly string[] = []
): { id: string; count: number; left: number } | null => {
  const next = ROOM_REWARDS.find(
    ({ id, count }) => books < count && !alreadyUnlocked.includes(id)
  );
  return next
    ? { id: next.id, count: next.count, left: next.count - books }
    : null;
};

export const unlockedBetween = (from: number, to: number): string[] =>
  ROOM_REWARDS.filter(
    (milestone) => milestone.count > from && milestone.count <= to
  ).map((milestone) => milestone.id);

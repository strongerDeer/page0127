import type { TimeOfDay } from '../model/timeOfDay';

/**
 * 창밖 계절 배경(public/images/library-preview/backgrounds).
 * 창 유리 두 칸(SVG clipPath) 안에만 그린다. 방 그림 자체는 그대로라 계절이 바뀌어도 서재는 같다.
 */
export const BACKGROUND_PLACES = [
  { id: 'sea', name: '바다' },
  { id: 'city', name: '빌딩 숲' },
  { id: 'city-distant', name: '멀리 보이는 도심' },
] as const;

type SelectableBackgroundPlace = (typeof BACKGROUND_PLACES)[number]['id'];

export const BACKGROUND_SEASONS = [
  { id: 'spring', name: '봄' },
  { id: 'summer', name: '여름' },
  { id: 'autumn', name: '가을' },
  { id: 'winter', name: '겨울' },
] as const;

// 독서 성향 서재는 미리보기 목록 밖의 배경도 사용한다.
export type BackgroundPlace = SelectableBackgroundPlace | 'sky' | 'coast' | 'garden';

export type BackgroundSeason = (typeof BACKGROUND_SEASONS)[number]['id'];

export const isCoastalBackground = (src: string) =>
  src.startsWith('/images/library-preview/backgrounds/coast-');

export const COAST_MONSOON_BACKGROUND =
  '/images/library-preview/backgrounds/coast-summer-monsoon-v1.webp';
export const SEA_CLOUDS_BACKGROUND =
  '/images/library-preview/backgrounds/sea-clouds-day-detail-v1.webp';

export const SEA_CLOUD_SKY =
  '/images/library-preview/backgrounds/sea-cloud-clear-v2.webp';

const CITY_BACKGROUND_NAMES = {
  city: 'city-buildings',
  'city-distant': 'city-distant',
} as const;

export const cityWindowPlace = (
  value: unknown
): 'city' | 'city-distant' | undefined =>
  value === 'city' || value === 'city-distant' ? value : undefined;

const WINDOW_REPAINT_DIRECTORY = '/images/library-preview/backgrounds/repaint';

const cityBackground = (
  place: keyof typeof CITY_BACKGROUND_NAMES,
  season: BackgroundSeason,
  time: 'day' | 'night'
) => `${WINDOW_REPAINT_DIRECTORY}/${CITY_BACKGROUND_NAMES[place]}-${season}-${time}-v9.webp`;

export const isRepaintedSeaBackground = (src: string) =>
  src.startsWith(`${WINDOW_REPAINT_DIRECTORY}/sea-`);

export const isSeaBackground = (src: string) =>
  src === SEA_CLOUDS_BACKGROUND || isRepaintedSeaBackground(src);

export const isCityBackground = (src: string) =>
  src.startsWith(`${WINDOW_REPAINT_DIRECTORY}/city-`) ||
  Object.values(CITY_BACKGROUND_NAMES).some((name) =>
    src.startsWith(`/images/library-preview/backgrounds/${name}-`)
  );

export const SEA_LIGHTHOUSE = {
  src: '/images/library-preview/backgrounds/sea-lighthouse-v1.webp',
  x: 311.8,
  y: 436.3,
  w: 2.85,
  h: 8.3,
} as const;

// 마을 뒤 해안선에 맞춘 등대. 배경은 공통 WINDOW_VIEW의 가운데를 잘라 쓴다.
export const COAST_LIGHTHOUSE = {
  src: SEA_LIGHTHOUSE.src,
  x: 307.6,
  y: 382.2,
  w: 1.45,
  h: 3.9,
} as const;

const skyUrl = (time: TimeOfDay) =>
  `/images/library-preview/backgrounds/sky-${time}-hd.webp`;

export const cherryTreeUrl = (season: BackgroundSeason) =>
  `/images/library-preview/backgrounds/cherry-tree-${season}-hd.webp`;

export const backgroundUrl = (
  place: BackgroundPlace,
  season: BackgroundSeason
) => {
  if (place === 'sky') {
    return skyUrl('day');
  }
  const city = cityWindowPlace(place);
  if (city) return cityBackground(city, season, 'day');
  if (place === 'sea') return `${WINDOW_REPAINT_DIRECTORY}/sea-${season}-day-v6.webp`;
  return `/images/library-preview/backgrounds/${place}-${season}.webp`;
};

/**
 * 하늘은 모든 계절에 네 시간대 그림을 공유한다. 해안 도시에는 봄 시간대 그림이 있다.
 * 전용 그림이 없는 시간대에는 낮 배경에 기존 창 색 막을 씌운다.
 */
export const timedBackgroundUrl = (
  place: BackgroundPlace,
  season: BackgroundSeason,
  time: TimeOfDay
): string | null => {
  if (place === 'sky') {
    return skyUrl(time);
  }
  const city = cityWindowPlace(place);
  if (city) return time === 'dusk' || time === 'night'
    ? cityBackground(city, season, 'night')
    : null;
  return place === 'coast' && season === 'spring'
    ? `/images/library-preview/backgrounds/coast-spring-${time}.webp`
    : null;
};

/** 계절 재생 — 다음 계절(겨울 다음은 봄) */
export const nextSeason = (season: BackgroundSeason): BackgroundSeason => {
  const index = BACKGROUND_SEASONS.findIndex((item) => item.id === season);
  return BACKGROUND_SEASONS[(index + 1) % BACKGROUND_SEASONS.length].id;
};

/** 블루 원화의 유리에 맞춘 공통 창 좌표 */
export const WINDOW_PANES = [
  { x: 208.5, y: 294.7, w: 54, h: 247.25 },
  { x: 278, y: 294.7, w: 53.65, h: 247.25 },
] as const;

/** 두 칸을 덮는 배경 그림 상자 — 한 장을 두 칸에 걸쳐 보이게 한다 */
export const WINDOW_VIEW = {
  ...WINDOW_PANES[0],
  w: WINDOW_PANES[1].x + WINDOW_PANES[1].w - WINDOW_PANES[0].x,
} as const;

export const WINDOW_FRAME = { x: 195, y: 281, w: 151, h: 274 } as const;

export const WINDOW_CLOUD = {
  src: '/images/library-preview/backgrounds/window-cloud-hd.webp',
  x: WINDOW_VIEW.x - 72,
  y: 402,
  w: 72,
  h: 22,
} as const;

export const WINDOW_DISTANT_BUILDINGS = {
  src: '/images/library-preview/backgrounds/window-distant-buildings-grounded-v2.webp',
  x: 211,
  y: 498.5,
  w: 125,
  h: 42.7,
} as const;

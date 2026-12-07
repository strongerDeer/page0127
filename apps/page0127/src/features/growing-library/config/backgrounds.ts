/**
 * 창밖 계절 배경 — 장소 2곳 × 계절 4개 = 8장(public/images/library-preview/backgrounds).
 * 창 유리 두 칸(SVG clipPath) 안에만 그린다. 방 그림 자체는 그대로라 계절이 바뀌어도 서재는 같다.
 */
export const BACKGROUND_PLACES = [
  { id: 'coast', name: '해안 도시' },
  { id: 'garden', name: '정원' },
  // HJ GPT 그림(2026-12-07) — 아파트·빌딩이 보이는 도시. 아직 계절별 그림이 없어 한 장을 모든 계절에 쓴다
  { id: 'city', name: '도시' },
] as const;

/** 계절별 그림이 없는 장소 — 한 장(<place>.webp)을 모든 계절에 쓴다 */
const SINGLE_VIEW_PLACES: ReadonlySet<string> = new Set(['city']);

export const BACKGROUND_SEASONS = [
  { id: 'spring', name: '봄' },
  { id: 'summer', name: '여름' },
  { id: 'autumn', name: '가을' },
  { id: 'winter', name: '겨울' },
] as const;

export type BackgroundPlace = (typeof BACKGROUND_PLACES)[number]['id'];
export type BackgroundSeason = (typeof BACKGROUND_SEASONS)[number]['id'];

export const backgroundUrl = (
  place: BackgroundPlace,
  season: BackgroundSeason
) =>
  SINGLE_VIEW_PLACES.has(place)
    ? `/images/library-preview/backgrounds/${place}.webp`
    : `/images/library-preview/backgrounds/${place}-${season}.webp`;

/**
 * 시간대별 창밖 그림(재미나이 테스트, 2026-12-07) — 같은 구도로 새벽·낮·저녁·밤 4장.
 * 있으면 색 막(windowShade)을 씌우지 않고 이 그림을 그대로 쓴다. 지금은 해안 도시 봄만 있다.
 */
const TIMED_BACKGROUNDS: ReadonlySet<string> = new Set(['coast-spring']);

export const timedBackgroundUrl = (
  place: BackgroundPlace,
  season: BackgroundSeason,
  time: 'dawn' | 'day' | 'dusk' | 'night'
): string | null =>
  TIMED_BACKGROUNDS.has(`${place}-${season}`)
    ? `/images/library-preview/backgrounds/${place}-${season}-${time}.webp`
    : null;

/** 계절 재생 — 다음 계절(겨울 다음은 봄) */
export const nextSeason = (season: BackgroundSeason): BackgroundSeason => {
  const index = BACKGROUND_SEASONS.findIndex((item) => item.id === season);
  return BACKGROUND_SEASONS[(index + 1) % BACKGROUND_SEASONS.length].id;
};

/** 창 유리 두 칸(장면 좌표) */
export const WINDOW_PANES = [
  { x: 208.7, y: 294.6, w: 54.7, h: 244.3 },
  { x: 278.5, y: 294.6, w: 53.9, h: 244.3 },
] as const;

/** 두 칸을 덮는 배경 그림 상자 — 한 장을 두 칸에 걸쳐 보이게 한다 */
export const WINDOW_VIEW = { x: 208.7, y: 294.6, w: 123.7, h: 244.3 } as const;

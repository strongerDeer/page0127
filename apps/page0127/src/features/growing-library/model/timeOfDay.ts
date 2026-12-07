/**
 * 자라는 서재의 시간대 — 서울 시각으로 새벽·낮·저녁·밤을 정하고, 방에 씌울 빛을 고른다.
 *
 * 방 그림은 한 장(낮)이다. 시간대마다 그림을 따로 그리지 않고 SVG 위에 색 막(multiply)을 덮어
 * 어둡게·푸르게·노을빛으로 바꾼다(HJ A안, 2026-12-07). 소품이 늘어도 시간대 그림을 다시 그릴
 * 필요가 없어서다. 밤에 어색하면 그 시간대만 손으로 그린 그림으로 바꾸면 된다.
 */

export type TimeOfDay = 'dawn' | 'day' | 'dusk' | 'night';

export const TIME_OF_DAY_LABEL: Record<TimeOfDay, string> = {
  dawn: '새벽',
  day: '낮',
  dusk: '저녁',
  night: '밤',
};

export const MINUTES_PER_DAY = 24 * 60;

/** 시간대 경계(시) — 새벽 4~7시, 낮 7~17시, 저녁 17~20시, 나머지 밤 */
export const timeOfDayAt = (minutes: number): TimeOfDay => {
  const hour = Math.floor(normalizeMinutes(minutes) / 60);
  if (hour >= 4 && hour < 7) return 'dawn';
  if (hour >= 7 && hour < 17) return 'day';
  if (hour >= 17 && hour < 20) return 'dusk';
  return 'night';
};

export const normalizeMinutes = (minutes: number): number =>
  ((Math.round(minutes) % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;

/**
 * 서울 기준 "자정부터 몇 분"인가.
 *
 * 서버(Vercel, UTC)와 브라우저(사용자 시간대)가 같은 값을 내야 첫 화면이 서버 HTML 과 같다
 * (다르면 hydration 경고 + 밤→낮 깜빡임). 그래서 기기 시간대가 아니라 Asia/Seoul 로 고정한다.
 */
export const seoulMinutes = (date: Date): number => {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Seoul',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date);
  const pick = (type: string) =>
    Number(parts.find((part) => part.type === type)?.value ?? 0);
  return pick('hour') * 60 + pick('minute');
};

export const formatClock = (minutes: number): string => {
  const m = normalizeMinutes(minutes);
  const hh = String(Math.floor(m / 60)).padStart(2, '0');
  const mm = String(m % 60).padStart(2, '0');
  return `${hh}:${mm}`;
};

export type RoomLight = {
  /** 방 전체에 곱하기(multiply)로 덮는 색 — 어둡게·물들게 */
  shade: { color: string; opacity: number } | null;
  /** 창밖 풍경에만 한 겹 더(밤 하늘은 방보다 더 어둡다) */
  windowShade: { color: string; opacity: number } | null;
  /** 조명 빛 번짐 세기(0 = 끔). 밤에 가장 세다 */
  lampGlow: number;
  /**
   * 방 그림에 구워진 낮 햇빛 무늬를 얼마나 지울지(0 = 그대로, 1 = 다 지움).
   * 방 그림이 낮 한 장뿐이라 밤에도 햇빛 무늬가 남았다 — 밤용 그림을 받기 전까지 필터로 메운다(HJ A안).
   */
  sunPatches: number;
};

/**
 * 시간대별 빛.
 * 색은 방 그림의 크림·파랑과 어울리게 골랐다 — 밤은 남색, 저녁은 살구색, 새벽은 옅은 보라.
 * 막을 너무 진하게 하면 책등 글씨가 안 보여 책장이 죽는다. 밤도 책이 알아볼 만큼만 어둡게.
 */
export const ROOM_LIGHT: Record<TimeOfDay, RoomLight> = {
  day: { shade: null, windowShade: null, lampGlow: 0, sunPatches: 0 },
  dawn: {
    shade: { color: '#a9b6e6', opacity: 0.42 },
    windowShade: { color: '#e9b7c8', opacity: 0.35 },
    lampGlow: 0.45,
    sunPatches: 0.6,
  },
  dusk: {
    shade: { color: '#f0a979', opacity: 0.38 },
    windowShade: { color: '#ef8f6a', opacity: 0.4 },
    lampGlow: 0.6,
    sunPatches: 0.5,
  },
  night: {
    shade: { color: '#27386e', opacity: 0.62 },
    windowShade: { color: '#101a3d', opacity: 0.55 },
    lampGlow: 1,
    sunPatches: 1,
  },
};

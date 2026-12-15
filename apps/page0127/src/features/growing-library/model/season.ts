import type { BackgroundSeason } from '../config/backgrounds';

/**
 * 계절 따라가기(HJ, 2026-12-07 "계절의 변화 추가") — 서울 날짜로 계절을 정한다.
 * 3~5월 봄, 6~8월 여름, 9~11월 가을, 12~2월 겨울(기상청 구분과 같다).
 * 시간대(seoulMinutes)처럼 서버와 브라우저가 같은 값을 내야 해서 Asia/Seoul 로 고정한다.
 */
export const seoulMonth = (date: Date): number =>
  Number(
    new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Seoul',
      month: 'numeric',
    }).format(date)
  );

/** 제목에 크리스마스가 들어가지 않는 대표 작품도 포함한다. */
export const isChristmasBookTitle = (title: string): boolean => {
  const normalized = title
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, '');
  return /크리스마스|christmas|성탄|산타클로스|santaclaus|이처럼사소한것들|smallthingslikethese/.test(
    normalized
  );
};

export const seasonOfMonth = (month: number): BackgroundSeason => {
  if (month >= 3 && month <= 5) return 'spring';
  if (month >= 6 && month <= 8) return 'summer';
  if (month >= 9 && month <= 11) return 'autumn';
  return 'winter';
};

/** 계절마다 창밖에 날리는 것 */
export const SEASON_WEATHER: Record<
  BackgroundSeason,
  { kind: 'petal' | 'rain' | 'leaf' | 'snow'; label: string }
> = {
  spring: { kind: 'petal', label: '벚꽃잎이 날려요' },
  summer: { kind: 'rain', label: '여름비가 내려요' },
  autumn: { kind: 'leaf', label: '낙엽이 떨어져요' },
  winter: { kind: 'snow', label: '눈이 내려요' },
};

/**
 * 새해 창문 글씨(HJ, 2026-12-08) — 12월 31일부터 1월 7일까지 창문 유리에 흰 마커로
 * "Happy New Year 2027" 처럼 적어 둔다. 맞이하는 해를 돌려주고, 그 기간이 아니면 null.
 */
const NEW_YEAR_LAST_DAY = 7;

export const newYearOf = (date: Date): number | null => {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
  }).formatToParts(date);
  const get = (type: string) =>
    Number(parts.find((part) => part.type === type)?.value);
  const year = get('year');
  const month = get('month');
  const day = get('day');
  if (month === 12 && day === 31) return year + 1;
  if (month === 1 && day <= NEW_YEAR_LAST_DAY) return year;
  return null;
};

/** 비가 올 확률을 높이는 장마 기간. */
export const isRainySeason = (month: number, day = 1): boolean =>
  (month === 6 && day >= 20) || month === 7;

export const seoulMonthDay = (date: Date): { month: number; day: number } => {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Seoul',
    month: 'numeric',
    day: 'numeric',
  }).formatToParts(date);
  const get = (type: string) =>
    Number(parts.find((part) => part.type === type)?.value);
  return { month: get('month'), day: get('day') };
};

export type WindowWeatherKind = 'petal' | 'rain' | 'leaf' | 'snow' | 'clear';

export const weatherKind = (
  season: BackgroundSeason,
  precipitation: boolean
): WindowWeatherKind => {
  if (precipitation) return season === 'winter' ? 'snow' : 'rain';
  return season === 'spring' || season === 'autumn'
    ? SEASON_WEATHER[season].kind
    : 'clear';
};

const PRECIPITATION_CHANCE: Record<BackgroundSeason, number> = {
  spring: 0.16,
  summer: 0.28,
  autumn: 0.18,
  winter: 0.26,
};

/** 같은 서울 날짜와 3시간 구간에서는 새로고침해도 같은 날씨를 보여 준다. */
export const weatherForTime = (
  season: BackgroundSeason,
  { year, month, day }: { year: number; month: number; day: number },
  minutes: number
): WindowWeatherKind => {
  const slot = Math.floor(minutes / 180);
  const seed = (year * 372 + month * 31 + day) * 8 + slot;
  let hash = Math.imul(seed ^ (seed >>> 16), 0x45d9f3b);
  hash = Math.imul(hash ^ (hash >>> 16), 0x45d9f3b);
  const roll = ((hash ^ (hash >>> 16)) >>> 0) / 2 ** 32;
  const chance = season === 'summer' && isRainySeason(month, day)
    ? 0.5
    : PRECIPITATION_CHANCE[season];
  return weatherKind(season, roll < chance);
};

export const WEATHER_LABEL: Record<WindowWeatherKind, string> = {
  petal: '벚꽃잎이 날려요',
  rain: '비가 내려요',
  leaf: '낙엽이 떨어져요',
  snow: '눈이 내려요',
  clear: '맑은 하늘이 보여요',
};

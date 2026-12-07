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

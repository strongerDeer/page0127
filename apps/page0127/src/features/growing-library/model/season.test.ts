import { describe, expect, it } from 'vitest';

import {
  BACKGROUND_SEASONS,
  backgroundUrl,
  isSeaBackground,
  timedBackgroundUrl,
} from '../config/backgrounds';
import {
  isRainySeason,
  newYearOf,
  seasonOfMonth,
  seoulMonth,
  seoulMonthDay,
  showChristmasOrnaments,
  weatherForTime,
  weatherKind,
} from './season';

describe('계절 따라가기', () => {
  it.each(BACKGROUND_SEASONS)('$name 바다는 계절별 원화에 기존 등대와 조명을 적용한다', ({ id }) => {
    const sea = backgroundUrl('sea', id);
    expect(isSeaBackground(sea)).toBe(true);
    expect(sea.endsWith(`/sea-${id}-day-v6.webp`)).toBe(true);
    for (const time of ['dawn', 'day', 'dusk', 'night'] as const) {
      expect(timedBackgroundUrl('sea', id, time)).toBeNull();
    }
  });

  it.each(BACKGROUND_SEASONS)('$name 두 도심에 같은 계절의 낮·밤 원화를 쓴다', ({ id }) => {
    for (const [place, file] of [['city', 'city-buildings'], ['city-distant', 'city-distant']] as const) {
      expect(backgroundUrl(place, id)).toContain(`/${file}-${id}-day-v9.webp`);
      expect(timedBackgroundUrl(place, id, 'night')).toContain(`/${file}-${id}-night-v9.webp`);
      expect(timedBackgroundUrl(place, id, 'day')).toBeNull();
    }
  });

  it.each([
    ['2026-12-19T14:59:59Z', false],
    ['2026-12-19T15:00:00Z', true],
    ['2026-12-25T14:59:59Z', true],
    ['2026-12-25T15:00:00Z', false],
    ['2027-01-20T03:00:00Z', false],
  ] as const)('서재와 이미지의 장식 기간은 서울 12월 20~25일 (%s)', (time, visible) => {
    expect(showChristmasOrnaments(seoulMonthDay(new Date(time)), null)).toBe(visible);
  });

  it('재생과 영상은 저장 날짜에 상관없이 12월에만 장식한다', () => {
    for (const day of [1, 22, 31]) {
      for (let step = 0; step <= 12; step++) {
        expect(showChristmasOrnaments({ month: 12, day }, step)).toBe(step === 12);
      }
    }
  });

  it('달로 계절을 정한다', () => {
    expect([1, 3, 6, 9, 12].map(seasonOfMonth)).toEqual([
      'winter',
      'spring',
      'summer',
      'autumn',
      'winter',
    ]);
  });

  it('서울 날짜 기준 — UTC 11월 30일 밤은 서울 12월', () => {
    expect(seoulMonth(new Date('2026-11-30T16:00:00Z'))).toBe(12);
  });

  it('새해 글씨는 서울 12월 31일~1월 7일, 맞이하는 해로', () => {
    expect(newYearOf(new Date('2026-12-30T15:00:00Z'))).toBe(2027); // 서울 12/31 0시
    expect(newYearOf(new Date('2027-01-07T14:59:00Z'))).toBe(2027); // 서울 1/7 23:59
    expect(newYearOf(new Date('2027-01-07T15:00:00Z'))).toBeNull(); // 서울 1/8
    expect(newYearOf(new Date('2026-12-30T14:59:00Z'))).toBeNull(); // 서울 12/30
  });

  it('여름은 장마철(6/20~7/31)만 비, 나머지는 맑음', () => {
    expect(isRainySeason(6, 19)).toBe(false);
    expect(isRainySeason(6, 20)).toBe(true);
    expect(isRainySeason(7, 31)).toBe(true);
    expect(isRainySeason(8, 1)).toBe(false);
    expect(weatherKind('summer', false)).toBe('clear');
    expect(weatherKind('summer', true)).toBe('rain');
    expect(weatherKind('winter', false)).toBe('clear');
    expect(weatherKind('winter', true)).toBe('snow');
    expect(weatherKind('spring', false)).toBe('petal');
    expect(weatherKind('autumn', true)).toBe('rain');
  });
});

describe('서재 자동 날씨', () => {
  it('같은 날짜와 3시간 구간에는 같은 날씨를 유지한다', () => {
    const date = { year: 2026, month: 12, day: 13 };
    expect(weatherForTime('winter', date, 720)).toBe(weatherForTime('winter', date, 899));
  });

  it.each([
    ['winter', 12, 'clear', 'snow'],
    ['spring', 4, 'petal', 'rain'],
    ['summer', 7, 'clear', 'rain'],
    ['autumn', 10, 'leaf', 'rain'],
  ] as const)('%s은 강수와 마른 날씨가 번갈아 나타난다', (season, month, dry, wet) => {
    const outcomes = new Set(Array.from({ length: 24 }, (_, index) =>
      weatherForTime(season, { year: 2026, month, day: 1 + Math.floor(index / 8) }, (index % 8) * 180)
    ));
    expect(outcomes).toEqual(new Set([dry, wet]));
  });
});

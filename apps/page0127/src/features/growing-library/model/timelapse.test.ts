import { describe, expect, it } from 'vitest';

import {
  demoCountAt,
  demoYear,
  isOnShelfBy,
  replayMonthBooks,
  TIMELAPSE_FINALE_TRANSITION_MS,
  TIMELAPSE_FRAMES,
  TIMELAPSE_STEPS,
  yearSummary,
} from './timelapse';
import { timeOfDayAt } from './timeOfDay';

describe('1년 돌려보기', () => {
  it('지난해 책과 날짜 모르는 책은 처음부터 꽂혀 있다', () => {
    expect(isOnShelfBy('2025-11-02', 2026, 0)).toBe(true);
    expect(isOnShelfBy(null, 2026, 0)).toBe(true);
  });

  it('올해 책은 그달이 되어야 꽂힌다', () => {
    expect(isOnShelfBy('2026-03-15', 2026, 2)).toBe(false);
    expect(isOnShelfBy('2026-03-15', 2026, 3)).toBe(true);
  });

  it('해만 아는 올해 책은 12월에, 내년 책은 꽂히지 않는다', () => {
    expect(isOnShelfBy('2026', 2026, 11)).toBe(false);
    expect(isOnShelfBy('2026', 2026, 12)).toBe(true);
    expect(isOnShelfBy('2027-01-01', 2026, 12)).toBe(false);
  });

  it('월별 장면에 해당 월의 공개 표지와 제목 대체 표지를 보여 준다', () => {
    const by = (id: string, title: string, completedOn: string | null, art: string | null = null) => ({
      id, title, color: '#415a74', completedOn, art, kind: art ? 'cover' as const : 'spine' as const,
    });
    const books = [
      by('previous', '작년 책', '2025-01-20', '/previous.webp'),
      by('plain', '표지 없는 책', '2026-01-01'),
      by('private', '비공개 도서', '2026-01-03'),
      by('covered', '표지가 있는 책', '2026-01-27', '/book.webp'),
      by('year-only', '완독 연도만 기록한 책', '2026'),
      by('unknown', '날짜 모름', null),
    ];
    expect(replayMonthBooks(books, 2026, 1).map(({ id, cover }) => [id, cover])).toEqual([
      ['covered', '/book.webp'],
      ['plain', null],
    ]);
    expect(replayMonthBooks(books, 2026, 2)).toEqual([]);
    expect(replayMonthBooks(books, 2026, 12).map(({ id }) => id)).toEqual(['year-only']);
  });

  it('1월 낮부터 12월 낮까지 보여 주고 마지막에만 불을 끈 밤으로 전환한다', () => {
    const months = TIMELAPSE_FRAMES.slice(0, -2);
    const [lightsOut, recap] = TIMELAPSE_FRAMES.slice(-2);
    expect(TIMELAPSE_FRAMES).toHaveLength(TIMELAPSE_STEPS + 1);
    expect(months.map(({ step }) => step)).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12,
    ]);
    expect(
      months.every(
        ({ minutes, transition }) =>
          timeOfDayAt(minutes) === 'day' && transition === undefined
      )
    ).toBe(true);
    expect(lightsOut).toMatchObject({
      step: 12,
      lamp: 0,
      phase: 'lights-out',
      duration: TIMELAPSE_FINALE_TRANSITION_MS,
      transition: TIMELAPSE_FINALE_TRANSITION_MS,
    });
    expect(recap).toMatchObject({
      step: 12,
      lamp: 0,
      phase: 'recap',
      minutes: lightsOut.minutes,
    });
    expect(timeOfDayAt(lightsOut.minutes)).toBe('night');
    expect(recap.duration).toBeGreaterThan(recap.transition!);
  });

  it('데모 1년치는 1월 1일 1권에서 12월 100권까지 쌓인다', () => {
    const books = Array.from({ length: 169 }, (_, i) => ({
      id: String(i),
      completedOn: null,
    }));
    const year = demoYear(books, 2026);
    expect(year).toHaveLength(100);
    const on = (step: number) =>
      year.filter((b) => isOnShelfBy(b.completedOn, 2026, step)).length;
    expect(on(0)).toBe(1);
    expect(on(12)).toBe(100);
    for (let step = 0; step <= 12; step += 1)
      expect(on(step)).toBe(demoCountAt(step));
  });

  it('한 해 결산은 올해 권수와 가장 많이 읽은 달을 센다', () => {
    const books = [
      '2025-12-01',
      '2026-03-02',
      '2026-03-20',
      '2026-07-01',
      '2026',
      null,
    ].map((completedOn) => ({ completedOn }));
    expect(yearSummary(books, 2026)).toEqual({
      yearCount: 4,
      bestMonth: 3,
      bestMonthCount: 2,
    });
    expect(yearSummary([], 2026)).toEqual({
      yearCount: 0,
      bestMonth: null,
      bestMonthCount: 0,
    });
  });
});

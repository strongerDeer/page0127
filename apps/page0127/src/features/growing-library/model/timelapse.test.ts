import { describe, expect, it } from 'vitest';

import {
  demoCountAt,
  demoYear,
  isOnShelfBy,
  TIMELAPSE_FRAMES,
  TIMELAPSE_STEPS,
  yearSummary,
} from './timelapse';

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

  it('밤에 불이 켜지며 시작해 1~12월을 지나 12월 밤으로 끝난다', () => {
    const first = TIMELAPSE_FRAMES[0];
    const last = TIMELAPSE_FRAMES.at(-1)!;
    expect(first).toMatchObject({ step: 0, night: true, lamp: 0 });
    const lamps = TIMELAPSE_FRAMES.filter((f) => f.step === 0).map(
      (f) => f.lamp
    );
    expect(lamps).toEqual([...lamps].sort((a, b) => a - b));
    expect(last).toMatchObject({
      step: TIMELAPSE_STEPS - 1,
      night: true,
      lamp: 1,
    });
    const months = TIMELAPSE_FRAMES.filter((f) => !f.night).map((f) => f.step);
    expect(months).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    expect(TIMELAPSE_FRAMES.find((f) => f.step === 1)!.hold).toBe(3);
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

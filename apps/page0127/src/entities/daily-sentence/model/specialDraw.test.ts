import { describe, expect, it } from 'vitest';

import { buildSpecialDraws, specialDrawTitle } from './specialDraw';

const draws = (...dates: string[]) => dates.map((draw_date) => ({ draw_date }));

describe('buildSpecialDraws', () => {
  it('12/24·25에 뽑은 날은 크리스마스', () => {
    const map = buildSpecialDraws(
      draws('2026-12-23', '2026-12-24', '2026-12-25')
    );
    expect(map.get('2026-12-23')).toBeUndefined();
    expect(map.get('2026-12-24')).toBe('christmas');
    expect(map.get('2026-12-25')).toBe('christmas');
  });

  it('그해 첫 뽑기가 1월이면 그날만 year-first — 순서와 상관없이', () => {
    const map = buildSpecialDraws(
      draws('2027-01-09', '2027-01-03', '2027-01-05')
    );
    expect(map.get('2027-01-03')).toBe('year-first');
    expect(map.get('2027-01-05')).toBeUndefined();
    expect(map.get('2027-01-09')).toBeUndefined();
  });

  it('1/1에 뽑았으면 1/1이 첫 문장', () => {
    expect(buildSpecialDraws(draws('2027-01-01')).get('2027-01-01')).toBe(
      'year-first'
    );
  });

  it('그해 첫 뽑기가 2월 이후면 표시하지 않는다', () => {
    const map = buildSpecialDraws(draws('2027-02-01', '2027-03-01'));
    expect(map.size).toBe(0);
  });

  it('해마다 따로 센다 — 지난해 12월 기록은 새해 첫 뽑기에 영향 없음', () => {
    const map = buildSpecialDraws(
      draws('2026-11-20', '2026-12-31', '2027-01-02', '2028-01-15')
    );
    expect(map.get('2026-11-20')).toBeUndefined();
    expect(map.get('2027-01-02')).toBe('year-first');
    expect(map.get('2028-01-15')).toBe('year-first');
  });

  it('빈 목록이면 빈 Map', () => {
    expect(buildSpecialDraws([]).size).toBe(0);
  });
});

describe('specialDrawTitle', () => {
  it('종류별 제목', () => {
    expect(specialDrawTitle('christmas', '2026-12-25')).toBe(
      '크리스마스에 펼친 문장'
    );
    expect(specialDrawTitle('year-first', '2027-01-03')).toBe('2027 첫 문장');
    expect(specialDrawTitle(undefined, '2027-03-03')).toBe('오늘의 문장');
  });
});

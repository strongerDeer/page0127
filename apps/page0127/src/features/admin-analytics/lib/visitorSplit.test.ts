import { describe, expect, it } from 'vitest';

import {
  parseTotalsByRange,
  parseVisitorTypeByRange,
  summarizeVisitorSplit,
  toVisitorSplitRequests,
  VISITOR_PERIODS,
} from './visitorSplit';

const RANGES = {
  day: { from: '2026-12-23', to: '2026-12-23' },
  week: { from: '2026-12-17', to: '2026-12-23' },
  month: { from: '2026-11-24', to: '2026-12-23' },
};

/** GA 는 dateRanges 가 여러 개면 dateRange 차원을 붙인다 — 위치는 dimensionHeaders 로 찾는다 */
const report = (
  headers: string[],
  rows: { dims: string[]; users: number }[]
) => ({
  dimensionHeaders: headers.map((name) => ({ name })),
  rows: rows.map((r) => ({
    dimensionValues: r.dims.map((value) => ({ value })),
    metricValues: [{ value: String(r.users) }],
  })),
});

describe('toVisitorSplitRequests', () => {
  it('요청은 전체·블로그 2개씩, 각 요청에 어제·7일·30일 세 구간을 이름 붙여 한 번에', () => {
    const { base, split } = toVisitorSplitRequests(RANGES);
    expect(base).toHaveLength(2);
    expect(split).toHaveLength(2);
    for (const r of [...base, ...split]) {
      expect(r.dateRanges).toEqual([
        { startDate: '2026-12-23', endDate: '2026-12-23', name: 'day' },
        { startDate: '2026-12-17', endDate: '2026-12-23', name: 'week' },
        { startDate: '2026-11-24', endDate: '2026-12-23', name: 'month' },
      ]);
      expect(JSON.stringify(r.dimensionFilter)).toContain('"KR"');
    }
    expect(split[0].dimensions).toEqual([{ name: 'customUser:visitor_type' }]);
    expect(VISITOR_PERIODS).toEqual(['day', 'week', 'month']);
  });

  it('블로그는 /blog 목록과 /blog/ 글만 — /blogger 같은 서재 아이디는 빼려고 BEGINS_WITH /blog 를 쓰지 않는다', () => {
    const blog = JSON.stringify(toVisitorSplitRequests(RANGES).base[1]);
    expect(blog).toContain('"/blog/"');
    expect(blog).toContain('"EXACT"');
    expect(blog).not.toMatch(/"BEGINS_WITH","value":"\/blog"/);
  });
});

describe('parseTotalsByRange', () => {
  it('구간 이름별 사용자 수, 없는 구간은 0', () => {
    expect(
      parseTotalsByRange(
        report(
          ['dateRange'],
          [
            { dims: ['day'], users: 5 },
            { dims: ['month'], users: 40 },
          ]
        )
      )
    ).toEqual({ day: 5, week: 0, month: 40 });
  });
});

describe('parseVisitorTypeByRange', () => {
  it('dateRange 차원 위치가 어디든 헤더로 찾아 member·guest·not set 을 나눈다', () => {
    const parsed = parseVisitorTypeByRange(
      report(
        ['customUser:visitor_type', 'dateRange'],
        [
          { dims: ['member', 'day'], users: 1 },
          { dims: ['guest', 'day'], users: 4 },
          { dims: ['(not set)', 'week'], users: 9 },
          { dims: ['guest', 'week'], users: 6 },
        ]
      )
    );
    expect(parsed.day).toEqual({ member: 1, guest: 4, unknown: 0 });
    expect(parsed.week).toEqual({ member: 0, guest: 6, unknown: 9 });
    expect(parsed.month).toEqual({ member: 0, guest: 0, unknown: 0 });

    const flipped = parseVisitorTypeByRange(
      report(
        ['dateRange', 'customUser:visitor_type'],
        [{ dims: ['day', 'guest'], users: 4 }]
      )
    );
    expect(flipped.day.guest).toBe(4);
  });

  it('보고서가 없으면 전부 0', () => {
    expect(parseVisitorTypeByRange(undefined).day).toEqual({
      member: 0,
      guest: 0,
      unknown: 0,
    });
  });
});

describe('summarizeVisitorSplit', () => {
  const counts = (member: number, guest: number, unknown: number) => ({
    member,
    guest,
    unknown,
  });

  it('표시 없는 방문이 5% 이하면 GA 가 나눈 숫자를 그대로 쓴다', () => {
    expect(
      summarizeVisitorSplit(
        {
          total: 25,
          blog: 12,
          split: { total: counts(3, 22, 1), blog: counts(1, 11, 0) },
        },
        4
      )
    ).toEqual({
      mode: 'exact',
      total: 25,
      guest: 22,
      unknown: 1,
      blog: 12,
      blogGuest: 11,
    });
  });

  it('표시 없는 방문이 5% 넘으면(속성 붙이기 전이 섞인 7일·30일) 근사 — 손님을 작게 세지 않게', () => {
    const s = summarizeVisitorSplit(
      {
        total: 40,
        blog: 10,
        split: { total: counts(1, 9, 30), blog: counts(0, 3, 7) },
      },
      5
    );
    expect(s.mode).toBe('approx');
    expect(s.guest).toBe(35);
    expect(s.blogGuest).toBeNull();
  });

  it('나누기가 없으면 손님 = GA 전체 − 회원 수, 0 아래로 가지 않는다', () => {
    expect(
      summarizeVisitorSplit({ total: 25, blog: 12, split: null }, 4)
    ).toEqual({
      mode: 'approx',
      total: 25,
      guest: 21,
      unknown: 0,
      blog: 12,
      blogGuest: null,
    });
    expect(
      summarizeVisitorSplit({ total: 2, blog: 0, split: null }, 5).guest
    ).toBe(0);
  });
});

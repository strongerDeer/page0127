import { describe, expect, it } from 'vitest';

import {
  parseVisitorTypeRows,
  summarizeVisitorSplit,
  toVisitorSplitRequests,
} from './visitorSplit';

const row = (type: string, users: number) => ({
  dimensionValues: [{ value: type }],
  metricValues: [{ value: String(users) }],
});

describe('toVisitorSplitRequests', () => {
  it('하루치 전체·블로그 요청 2개, 한국 접속만', () => {
    const { base, split } = toVisitorSplitRequests('2026-12-23');
    expect(base).toHaveLength(2);
    expect(split).toHaveLength(2);
    for (const r of [...base, ...split]) {
      expect(r.dateRanges).toEqual([
        { startDate: '2026-12-23', endDate: '2026-12-23' },
      ]);
      expect(JSON.stringify(r.dimensionFilter)).toContain('"KR"');
    }
    expect(split[0].dimensions).toEqual([
      { name: 'customUser:visitor_type' },
    ]);
  });

  it('블로그는 /blog 목록과 /blog/ 글만 — /blogger 같은 서재 아이디는 빼려고 BEGINS_WITH /blog 를 쓰지 않는다', () => {
    const blog = JSON.stringify(toVisitorSplitRequests('2026-12-23').base[1]);
    expect(blog).toContain('"/blog/"');
    expect(blog).toContain('"EXACT"');
    expect(blog).not.toMatch(/"BEGINS_WITH","value":"\/blog"/);
  });
});

describe('parseVisitorTypeRows', () => {
  it('member·guest 를 나누고 표시 전(not set)은 따로 센다', () => {
    expect(
      parseVisitorTypeRows([
        row('member', 3),
        row('guest', 20),
        row('(not set)', 5),
      ])
    ).toEqual({ member: 3, guest: 20, unknown: 5 });
  });

  it('행이 없으면 0', () => {
    expect(parseVisitorTypeRows(undefined)).toEqual({
      member: 0,
      guest: 0,
      unknown: 0,
    });
  });
});

describe('summarizeVisitorSplit', () => {
  it('GA 표시가 있으면 GA 가 나눈 숫자를 그대로 쓴다', () => {
    const s = summarizeVisitorSplit(
      {
        total: 25,
        blog: 12,
        split: {
          total: { member: 3, guest: 22, unknown: 0 },
          blog: { member: 1, guest: 11, unknown: 0 },
        },
      },
      4
    );
    expect(s).toEqual({
      mode: 'exact',
      total: 25,
      guest: 22,
      unknown: 0,
      blog: 12,
      blogGuest: 11,
    });
  });

  it('표시가 아직 없으면(등록 전·붙이기 전) 손님 = GA 전체 − 회원 DAU 근사', () => {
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
  });

  it('전부 not set 이어도 근사로 떨어진다', () => {
    const s = summarizeVisitorSplit(
      {
        total: 10,
        blog: 2,
        split: {
          total: { member: 0, guest: 0, unknown: 10 },
          blog: { member: 0, guest: 0, unknown: 2 },
        },
      },
      3
    );
    expect(s.mode).toBe('approx');
    expect(s.guest).toBe(7);
  });

  it('회원 DAU 가 GA 보다 많아도(광고 차단 등) 손님은 0 아래로 가지 않는다', () => {
    expect(
      summarizeVisitorSplit({ total: 2, blog: 0, split: null }, 5).guest
    ).toBe(0);
  });
});

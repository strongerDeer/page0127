import { describe, expect, it } from 'vitest';

import {
  sumClaritySessions,
  summarizeClarityDay,
  summarizeClarityRange,
  topProblemPages,
} from './clarity';

// 2026-12-01 실제 응답에서 옮긴 모양(숫자만 바꿈)
const totals = (sessions: number, rage: number) => [
  {
    metricName: 'Traffic',
    information: [
      {
        totalSessionCount: sessions,
        totalBotSessionCount: 7,
        distinctUserCount: 5,
        pagesPerSessionPercentage: 1.8,
      },
    ],
  },
  { metricName: 'ScrollDepth', information: [{ averageScrollDepth: 70 }] },
  {
    metricName: 'EngagementTime',
    information: [{ totalTime: 214, activeTime: 40 }],
  },
  {
    metricName: 'RageClickCount',
    information: [
      {
        sessionsCount: sessions,
        sessionsWithMetricPercentage: rage,
        sessionsWithoutMetricPercentage: 100 - rage,
        pagesViews: 3,
        subTotal: '3',
      },
    ],
  },
];

const byUrl = [
  {
    metricName: 'RageClickCount',
    information: [
      {
        sessionsCount: 4,
        sessionsWithMetricPercentage: 50,
        Url: 'https://page0127.com/sentence',
      },
      {
        sessionsCount: 2,
        sessionsWithMetricPercentage: 50,
        Url: 'https://page0127.com/sentence?utm_source=x',
      },
      {
        sessionsCount: 9,
        sessionsWithMetricPercentage: 0,
        Url: 'https://page0127.com/',
      },
    ],
  },
];

describe('summarizeClarityDay', () => {
  it('확인된 필드 이름으로 읽는다', () => {
    const s = summarizeClarityDay(totals(5, 20));
    expect(s.sessions).toBe(5);
    expect(s.botSessions).toBe(7);
    expect(s.scrollDepth).toBe(70);
    expect(s.activeTime).toBe(40);
    expect(s.problems.RageClickCount).toBe(20);
    expect(s.problems.DeadClickCount).toBeNull();
  });

  it('모양이 달라도 죽지 않는다', () => {
    expect(summarizeClarityDay(null).sessions).toBeNull();
    expect(summarizeClarityDay({ error: 'x' }).sessions).toBeNull();
  });
});

describe('summarizeClarityRange', () => {
  it('비율은 세션으로 가중한다', () => {
    const r = summarizeClarityRange([
      { date: '2026-12-01', payload: { totals: totals(1, 100), byUrl: [] } },
      { date: '2026-12-02', payload: { totals: totals(9, 0), byUrl: [] } },
    ]);
    expect(r.sessions).toBe(10);
    expect(r.problems.RageClickCount).toBeCloseTo(10);
    expect(r.daily).toEqual([
      { date: '2026-12-01', sessions: 1 },
      { date: '2026-12-02', sessions: 9 },
    ]);
  });

  it('sumClaritySessions', () => {
    expect(
      sumClaritySessions([
        { totals: totals(3, 0), byUrl: [] },
        { totals: totals(4, 0), byUrl: [] },
      ])
    ).toBe(7);
  });
});

describe('topProblemPages', () => {
  it('쿼리만 다른 주소를 합치고, 문제 없는 페이지는 뺀다', () => {
    expect(
      topProblemPages([{ payload: { totals: [], byUrl } }], 'RageClickCount')
    ).toEqual([{ path: '/sentence', affected: 3, sessions: 6 }]);
  });
});

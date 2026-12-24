import { HUMAN_FILTER } from './ga4Reports';

import type { GaRow } from './ga4Reports';

/**
 * 어드민 홈 DAU·WAU·MAU 카드 밑줄 — 손님·블로그·전체(GA) (2026-12-24 HJ B안, WAU·MAU 도 HJ 선택).
 *
 * 어드민 DAU 는 우리 DB(user_daily_visits)라 로그인 회원만 센다. 블로그만 읽고 가는 손님은
 * GA 에만 남는다. 그래서 GA 에서 같은 구간 사용자를 받아 회원·손님으로 나눈다.
 *
 * - base: 전체·블로그 사용자 수. 맞춤 측정기준이 없어도 늘 된다.
 * - split: 같은 두 숫자를 GA 사용자 속성 visitor_type(shared/lib/analytics/visitorType)으로 나눈 것.
 *   GA 에 측정기준을 등록하지 않았으면 400 이 나므로 base 와 **따로** 보낸다(batch 하나가 실패하면 다 실패).
 * - split 이 없거나 (not set)이 5% 넘으면(속성을 붙이기 전 날짜가 섞임) 손님 = GA 전체 − 회원 수로 근사한다.
 *
 * 블로그 = /blog(목록) + /blog/…(글). BEGINS_WITH '/blog' 는 /blogger 같은 서재 아이디까지 잡아서 쓰지 않는다.
 * 사람 추정(한국 접속)만 센다 — 유입분석·이번 주 한눈에와 같은 기준.
 */

export const VISITOR_TYPE_DIMENSION = 'customUser:visitor_type';

const BLOG_FILTER = {
  orGroup: {
    expressions: [
      {
        filter: {
          fieldName: 'pagePath',
          stringFilter: { matchType: 'EXACT', value: '/blog' },
        },
      },
      {
        filter: {
          fieldName: 'pagePath',
          stringFilter: { matchType: 'BEGINS_WITH', value: '/blog/' },
        },
      },
    ],
  },
};

const BLOG_HUMAN_FILTER = {
  andGroup: { expressions: [BLOG_FILTER, HUMAN_FILTER] },
};

export const VISITOR_PERIODS = ['day', 'week', 'month'] as const;
export type VisitorPeriod = (typeof VISITOR_PERIODS)[number];

type Range = { from: string; to: string };

type GaRequest = {
  dateRanges: { startDate: string; endDate: string; name: VisitorPeriod }[];
  dimensions?: { name: string }[];
  metrics: { name: string }[];
  dimensionFilter: unknown;
};

/**
 * 어제(DAU)·최근 7일(WAU)·최근 30일(MAU) — 세 구간을 요청 하나에 이름 붙여 넣는다.
 * GA 의 구간별 activeUsers 는 "그 구간에 한 번이라도 온 순 사용자"라 WAU·MAU 정의와 같다.
 * 구간이 셋이어도 GA 호출은 base·split 두 번 그대로다.
 */
export const toVisitorSplitRequests = (
  ranges: Record<VisitorPeriod, Range>
): { base: GaRequest[]; split: GaRequest[] } => {
  const dateRanges = VISITOR_PERIODS.map((name) => ({
    startDate: ranges[name].from,
    endDate: ranges[name].to,
    name,
  }));
  const one = (dimensionFilter: unknown, byType: boolean): GaRequest => ({
    dateRanges,
    ...(byType ? { dimensions: [{ name: VISITOR_TYPE_DIMENSION }] } : {}),
    metrics: [{ name: 'activeUsers' }],
    dimensionFilter,
  });
  return {
    base: [one(HUMAN_FILTER, false), one(BLOG_HUMAN_FILTER, false)],
    split: [one(HUMAN_FILTER, true), one(BLOG_HUMAN_FILTER, true)],
  };
};

export type VisitorTypeCounts = {
  member: number;
  guest: number;
  /** 속성이 없던 방문 — (not set) */
  unknown: number;
};

export type GaReport = {
  dimensionHeaders?: { name?: string }[];
  rows?: GaRow[];
};

const byPeriod = <T>(make: () => T): Record<VisitorPeriod, T> => ({
  day: make(),
  week: make(),
  month: make(),
});

const isPeriod = (v: string | undefined): v is VisitorPeriod =>
  (VISITOR_PERIODS as readonly string[]).includes(v ?? '');

/** dateRange 차원이 몇 번째로 오는지는 헤더로 찾는다(GA 가 붙이는 위치에 기대지 않는다) */
const dimIndex = (report: GaReport | undefined, name: string): number =>
  report?.dimensionHeaders?.findIndex((h) => h.name === name) ?? -1;

const users = (r: GaRow): number => Number(r.metricValues?.[0]?.value ?? 0);

/** 차원 없는 보고서 → 구간별 사용자 수 */
export const parseTotalsByRange = (
  report: GaReport | undefined
): Record<VisitorPeriod, number> => {
  const out = byPeriod(() => 0);
  const at = Math.max(dimIndex(report, 'dateRange'), 0);
  for (const r of report?.rows ?? []) {
    const p = r.dimensionValues?.[at]?.value;
    if (isPeriod(p)) out[p] += users(r);
  }
  return out;
};

/** visitor_type 으로 나눈 보고서 → 구간별 member·guest·not set */
export const parseVisitorTypeByRange = (
  report: GaReport | undefined
): Record<VisitorPeriod, VisitorTypeCounts> => {
  const out = byPeriod<VisitorTypeCounts>(() => ({
    member: 0,
    guest: 0,
    unknown: 0,
  }));
  const rangeAt = dimIndex(report, 'dateRange');
  const typeAt = dimIndex(report, VISITOR_TYPE_DIMENSION);
  if (rangeAt < 0 || typeAt < 0) return out;
  for (const r of report?.rows ?? []) {
    const p = r.dimensionValues?.[rangeAt]?.value;
    if (!isPeriod(p)) continue;
    const type = r.dimensionValues?.[typeAt]?.value;
    if (type === 'member') out[p].member += users(r);
    else if (type === 'guest') out[p].guest += users(r);
    else out[p].unknown += users(r);
  }
  return out;
};

export type VisitorSplitInput = {
  total: number;
  blog: number;
  split: { total: VisitorTypeCounts; blog: VisitorTypeCounts } | null;
};

export type VisitorSplit = {
  /** exact = GA 가 visitor_type 으로 나눔, approx = GA 전체 − 회원 DAU */
  mode: 'exact' | 'approx';
  /** GA 전체 사용자(한국 접속) */
  total: number;
  guest: number;
  /** exact 일 때 속성 없이 들어온 사용자(붙이기 전 열린 탭 등) */
  unknown: number;
  blog: number;
  /** 블로그를 본 손님. approx 에선 회원이 블로그를 봤는지 몰라 null */
  blogGuest: number | null;
};

/** 이보다 많이 (not set) 이면 GA 의 회원·손님 나누기를 믿지 않는다 */
export const UNKNOWN_MAX_SHARE = 0.05;

export const summarizeVisitorSplit = (
  input: VisitorSplitInput,
  /** 같은 구간의 회원 수(DB: DAU·WAU·MAU) — 근사에 쓴다 */
  memberCount: number
): VisitorSplit => {
  const { total, blog, split } = input;
  const marked = split ? split.total.member + split.total.guest : 0;
  const seen = split ? marked + split.total.unknown : 0;
  // 속성 붙이기 전 방문이 섞인 구간(7일·30일은 한동안)은 손님을 작게 센다 → 표시 없는 방문이 5% 넘으면 근사
  if (split && marked > 0 && split.total.unknown <= seen * UNKNOWN_MAX_SHARE) {
    return {
      mode: 'exact',
      total,
      guest: split.total.guest,
      unknown: split.total.unknown,
      blog,
      blogGuest: split.blog.guest,
    };
  }
  return {
    mode: 'approx',
    total,
    guest: Math.max(total - memberCount, 0),
    unknown: 0,
    blog,
    blogGuest: null,
  };
};

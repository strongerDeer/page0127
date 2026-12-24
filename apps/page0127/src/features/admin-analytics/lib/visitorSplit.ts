import { HUMAN_FILTER } from './ga4Reports';

import type { GaRow } from './ga4Reports';

/**
 * 어드민 홈 "어제 방문자 — 회원·손님" (2026-12-24 HJ B안).
 *
 * 어드민 DAU 는 우리 DB(user_daily_visits)라 로그인 회원만 센다. 블로그만 읽고 가는 손님은
 * GA 에만 남는다. 그래서 GA 에서 하루치 사용자를 받아 회원·손님으로 나눈다.
 *
 * - base: 전체·블로그 사용자 수. 맞춤 측정기준이 없어도 늘 된다.
 * - split: 같은 두 숫자를 GA 사용자 속성 visitor_type(shared/lib/analytics/visitorType)으로 나눈 것.
 *   GA 에 측정기준을 등록하지 않았으면 400 이 나므로 base 와 **따로** 보낸다(batch 하나가 실패하면 다 실패).
 * - split 이 없거나 전부 (not set)이면(속성을 붙이기 전 날짜) 손님 = GA 전체 − 회원 DAU 로 근사한다.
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

type GaRequest = {
  dateRanges: { startDate: string; endDate: string }[];
  dimensions?: { name: string }[];
  metrics: { name: string }[];
  dimensionFilter: unknown;
};

/** date: KST 'YYYY-MM-DD'(GA 속성 시간대 기준 하루) */
export const toVisitorSplitRequests = (
  date: string
): { base: GaRequest[]; split: GaRequest[] } => {
  const one = (dimensionFilter: unknown, byType: boolean): GaRequest => ({
    dateRanges: [{ startDate: date, endDate: date }],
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

export const parseVisitorTypeRows = (
  rows: GaRow[] | undefined
): VisitorTypeCounts => {
  const out: VisitorTypeCounts = { member: 0, guest: 0, unknown: 0 };
  for (const r of rows ?? []) {
    const type = r.dimensionValues?.[0]?.value;
    const users = Number(r.metricValues?.[0]?.value ?? 0);
    if (type === 'member') out.member += users;
    else if (type === 'guest') out.guest += users;
    else out.unknown += users;
  }
  return out;
};

/** 차원 없는 보고서의 첫 숫자(행이 없으면 0) */
export const firstMetric = (rows: GaRow[] | undefined): number =>
  Number(rows?.[0]?.metricValues?.[0]?.value ?? 0);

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

export const summarizeVisitorSplit = (
  input: VisitorSplitInput,
  memberDau: number
): VisitorSplit => {
  const { total, blog, split } = input;
  if (split && split.total.member + split.total.guest > 0) {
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
    guest: Math.max(total - memberDau, 0),
    unknown: 0,
    blog,
    blogGuest: null,
  };
};

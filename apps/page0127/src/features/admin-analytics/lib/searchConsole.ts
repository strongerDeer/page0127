import {
  type DateRange,
  listDateKeys,
  shortDate,
} from '@/shared/lib/admin/dateRange';

import { slugFromPath } from './storyViews';

/**
 * Search Console 응답 → 화면 모양. 네트워크 없는 순수 함수라 테스트가 쉽다.
 * (요청은 api/searchConsole.ts)
 */

/** api 쪽 ScRow 와 같은 모양 — lib 가 api 를 import 하지 않게 구조만 받는다 */
export type ScRowLike = {
  keys: string[];
  clicks: number;
  impressions: number;
  ctr: number;
  position: number;
};

export type SearchDailyPoint = {
  date: string;
  label: string;
  clicks: number;
  impressions: number;
};

/**
 * dimensions ['date'] 결과를 기간 전체 날짜로 편다.
 * 검색 데이터는 2~3일 늦게 들어와 마지막 며칠은 행이 없다 — 0 으로 깔아 "비어 있음"이 보이게 한다.
 */
export const toSearchDaily = (
  rows: ScRowLike[],
  range: DateRange
): SearchDailyPoint[] => {
  const byDate = new Map(rows.map((r) => [r.keys[0] ?? '', r]));
  return listDateKeys(range).map((date) => {
    const r = byDate.get(date);
    return {
      date,
      label: shortDate(date),
      clicks: r?.clicks ?? 0,
      impressions: r?.impressions ?? 0,
    };
  });
};

/** 데이터가 실제로 들어온 마지막 날 — "여기까지 반영됨" 안내용. 없으면 null */
export const lastDataDate = (rows: ScRowLike[]): string | null =>
  rows.reduce<string | null>((max, r) => {
    const d = r.keys[0];
    if (!d || r.impressions === 0) return max;
    return !max || d > max ? d : max;
  }, null);

export type BlogSearchStats = {
  clicks: number;
  impressions: number;
  /** 0~1. 노출 0 이면 null */
  ctr: number | null;
  /** 노출 가중 평균 순위. 노출 0 이면 null */
  position: number | null;
  /** 클릭(같으면 노출) 가장 많은 검색어 */
  topQuery: string | null;
};

/** 'https://page0127.com/blog/a?x=1' → '/blog/a' (잘못된 주소는 그대로) */
const pathOf = (url: string): string => {
  try {
    return new URL(url).pathname;
  } catch {
    return url;
  }
};

/**
 * 글별 검색 숫자 — page 행(합계)과 page+query 행(대표 검색어)을 slug 로 모은다.
 *
 * 같은 글이 끝 슬래시·쿼리만 다른 주소로 여러 줄 올 수 있어 합친다.
 * 평균 순위는 노출로 가중한다 — 노출 1번인 주소의 순위 50 이 노출 100번인 순위 3 을 끌어내리면 안 된다.
 */
export const summarizeBlogSearch = (
  pageRows: ScRowLike[],
  pageQueryRows: ScRowLike[]
): Map<string, BlogSearchStats> => {
  type Acc = { clicks: number; impressions: number; posWeighted: number };
  const acc = new Map<string, Acc>();
  for (const r of pageRows) {
    const slug = slugFromPath(pathOf(r.keys[0] ?? ''));
    if (!slug) continue;
    const a = acc.get(slug) ?? { clicks: 0, impressions: 0, posWeighted: 0 };
    a.clicks += r.clicks;
    a.impressions += r.impressions;
    a.posWeighted += r.position * r.impressions;
    acc.set(slug, a);
  }

  const top = new Map<
    string,
    { query: string; clicks: number; impressions: number }
  >();
  for (const r of pageQueryRows) {
    const slug = slugFromPath(pathOf(r.keys[0] ?? ''));
    const query = r.keys[1];
    if (!slug || !query) continue;
    const cur = top.get(slug);
    if (
      !cur ||
      r.clicks > cur.clicks ||
      (r.clicks === cur.clicks && r.impressions > cur.impressions)
    ) {
      top.set(slug, { query, clicks: r.clicks, impressions: r.impressions });
    }
  }

  const out = new Map<string, BlogSearchStats>();
  for (const [slug, a] of acc) {
    out.set(slug, {
      clicks: a.clicks,
      impressions: a.impressions,
      ctr: a.impressions > 0 ? a.clicks / a.impressions : null,
      position: a.impressions > 0 ? a.posWeighted / a.impressions : null,
      topQuery: top.get(slug)?.query ?? null,
    });
  }
  return out;
};

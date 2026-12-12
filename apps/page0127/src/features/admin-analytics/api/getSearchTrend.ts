import { assertAdmin } from '@/shared/lib/admin/assertAdmin';

import {
  type BlogSearchStats,
  lastDataDate,
  type SearchDailyPoint,
  summarizeBlogSearch,
  toSearchDaily,
} from '../lib/searchConsole';
import { getScConfig, runSearchAnalytics } from './searchConsole';

import type { DateRange } from '@/shared/lib/admin/dateRange';

export type ScFailure =
  | { status: 'unconfigured'; missing: string[] }
  | { status: 'error'; message: string };

const toError = (label: string, e: unknown): ScFailure => {
  const message = e instanceof Error ? e.message : String(e);
  console.error(`[admin] ${label} 실패:`, message);
  return { status: 'error', message };
};

export type SearchTrendResult =
  | {
      status: 'ok';
      /** 사이트 전체 */
      all: SearchDailyPoint[];
      /** /blog 아래만 */
      blog: SearchDailyPoint[];
      /** 데이터가 들어온 마지막 날 — 2~3일 늦는 걸 화면이 밝힌다 */
      lastDate: string | null;
    }
  | ScFailure;

/**
 * 유입분석 "구글 검색 추이" — 날짜별 클릭·노출. 사이트 전체와 블로그를 나란히 두 번 묻는다.
 * (검색어 표 getSearchQueries 와 같은 서비스 계정, dimensions 만 ['date'])
 */
export async function getSearchTrend(
  range: DateRange
): Promise<SearchTrendResult> {
  await assertAdmin();
  const config = getScConfig();
  if (!config.ok) return { status: 'unconfigured', missing: config.missing };
  try {
    const q = {
      startDate: range.from,
      endDate: range.to,
      dimensions: ['date' as const],
    };
    const [all, blog] = await Promise.all([
      runSearchAnalytics(config.siteUrl, q),
      runSearchAnalytics(config.siteUrl, { ...q, pageContains: '/blog' }),
    ]);
    return {
      status: 'ok',
      all: toSearchDaily(all, range),
      blog: toSearchDaily(blog, range),
      lastDate: lastDataDate(all),
    };
  } catch (e) {
    return toError('Search Console 일별 조회', e);
  }
}

export type BlogSearchResult =
  { status: 'ok'; bySlug: Map<string, BlogSearchStats> } | ScFailure;

/** 책 이야기 어드민 — 글별 노출·클릭·클릭률·평균 순위·대표 검색어 (GSC page 기준) */
export async function getBlogSearch(
  range: DateRange
): Promise<BlogSearchResult> {
  await assertAdmin();
  const config = getScConfig();
  if (!config.ok) return { status: 'unconfigured', missing: config.missing };
  try {
    const base = {
      startDate: range.from,
      endDate: range.to,
      pageContains: '/blog/',
    };
    const [pages, pageQueries] = await Promise.all([
      runSearchAnalytics(config.siteUrl, { ...base, dimensions: ['page'] }),
      runSearchAnalytics(config.siteUrl, {
        ...base,
        dimensions: ['page', 'query'],
        rowLimit: 5000,
      }),
    ]);
    return { status: 'ok', bySlug: summarizeBlogSearch(pages, pageQueries) };
  } catch (e) {
    return toError('Search Console 글별 조회', e);
  }
}

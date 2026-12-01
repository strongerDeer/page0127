import {
  getCachedGoogleAccessToken,
  missingGoogleConfig,
} from '@/shared/lib/google/serviceAccount';

import 'server-only';

/**
 * Search Console 공용 요청 — 검색어 표·일별 추이·블로그 글별 숫자·이번 주 칸이 모두 이걸 쓴다.
 *
 * 인증은 GA 와 같은 서비스 계정(webmasters.readonly). 추가 키·결제 없음.
 * Search Analytics API 는 무료이고 한도가 분당 1,200번이라 어드민 한 명이 여는 화면엔 넉넉하다.
 */
export const SC_SCOPE = 'https://www.googleapis.com/auth/webmasters.readonly';

export type ScRow = {
  keys: string[];
  clicks: number;
  impressions: number;
  /** 0~1 */
  ctr: number;
  /** 1 = 맨 위 */
  position: number;
};

export type ScConfig =
  { ok: true; siteUrl: string } | { ok: false; missing: string[] };

export const getScConfig = (): ScConfig => {
  const siteUrl = process.env.SEARCH_CONSOLE_SITE_URL;
  const missing = missingGoogleConfig(
    siteUrl ? [] : ['SEARCH_CONSOLE_SITE_URL']
  );
  if (!siteUrl || missing.length > 0) return { ok: false, missing };
  return { ok: true, siteUrl };
};

export type ScQuery = {
  startDate: string;
  endDate: string;
  dimensions?: ('date' | 'page' | 'query')[];
  /** 주소에 이 글자가 든 페이지만 (예: '/blog') */
  pageContains?: string;
  rowLimit?: number;
};

/** searchAnalytics.query 한 번. 실패하면 던진다 — 부르는 쪽이 칸 단위로 안내를 고른다 */
export async function runSearchAnalytics(
  siteUrl: string,
  q: ScQuery
): Promise<ScRow[]> {
  const token = await getCachedGoogleAccessToken([SC_SCOPE]);
  const res = await fetch(
    `https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(siteUrl)}/searchAnalytics/query`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        startDate: q.startDate,
        endDate: q.endDate,
        dimensions: q.dimensions ?? [],
        rowLimit: q.rowLimit ?? 1000,
        ...(q.pageContains && {
          dimensionFilterGroups: [
            {
              filters: [
                {
                  dimension: 'page',
                  operator: 'contains',
                  expression: q.pageContains,
                },
              ],
            },
          ],
        }),
      }),
      cache: 'no-store',
    }
  );
  if (!res.ok) {
    throw new Error(
      `Search Console 조회 실패 (${res.status}): ${await res.text()}`
    );
  }
  const json = (await res.json()) as {
    rows?: Partial<ScRow>[];
  };
  return (json.rows ?? []).map((r) => ({
    keys: r.keys ?? [],
    clicks: r.clicks ?? 0,
    impressions: r.impressions ?? 0,
    ctr: r.ctr ?? 0,
    position: r.position ?? 0,
  }));
}

import { assertAdmin } from '@/shared/lib/admin/assertAdmin';
import {
  getCachedGoogleAccessToken,
  missingGoogleConfig,
} from '@/shared/lib/google/serviceAccount';

import { cacheGaResult } from '../lib/gaCache';
import { fetchWithGaRetry } from '../lib/gaRetry';
import {
  type GaReport,
  parseTotalsByRange,
  parseVisitorTypeByRange,
  toVisitorSplitRequests,
  VISITOR_PERIODS,
  type VisitorPeriod,
  type VisitorSplitInput,
} from '../lib/visitorSplit';

const GA_SCOPE = 'https://www.googleapis.com/auth/analytics.readonly';

type Range = { from: string; to: string };

export type GaVisitorSplit =
  | { status: 'ok'; periods: Record<VisitorPeriod, VisitorSplitInput> }
  | { status: 'unconfigured'; missing: string[] }
  | { status: 'error'; message: string };

type BatchJson = { reports?: GaReport[] };

const runBatch = async (
  propertyId: string,
  token: string,
  requests: unknown[]
): Promise<BatchJson> => {
  const res = await fetchWithGaRetry(() =>
    fetch(
      `https://analyticsdata.googleapis.com/v1beta/properties/${propertyId}:batchRunReports`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ requests }),
        cache: 'no-store',
      }
    )
  );
  if (!res.ok)
    throw new Error(`GA4 조회 실패 (${res.status}): ${await res.text()}`);
  return (await res.json()) as BatchJson;
};

/**
 * 어제·최근 7일·최근 30일(KST) 방문자를 GA 에서 회원·손님으로 — lib/visitorSplit.ts 설명 참고.
 * 나누기(split)는 GA 에 visitor_type 측정기준이 등록돼야 되므로, 실패해도 전체·블로그 숫자는 살린다.
 */
async function loadGaVisitorSplit(
  ranges: Record<VisitorPeriod, Range>
): Promise<GaVisitorSplit> {
  const propertyId = process.env.GA4_PROPERTY_ID;
  const missing = missingGoogleConfig(propertyId ? [] : ['GA4_PROPERTY_ID']);
  if (!propertyId || missing.length > 0)
    return { status: 'unconfigured', missing };

  try {
    const token = await getCachedGoogleAccessToken([GA_SCOPE]);
    const { base, split: splitRequests } = toVisitorSplitRequests(ranges);
    // GA 동시 요청 한도 때문에 줄 세워 보낸다(gaCache.ts 설명)
    const baseJson = await runBatch(propertyId, token, base);
    let split: {
      total: ReturnType<typeof parseVisitorTypeByRange>;
      blog: ReturnType<typeof parseVisitorTypeByRange>;
    } | null = null;
    try {
      const splitJson = await runBatch(propertyId, token, splitRequests);
      split = {
        total: parseVisitorTypeByRange(splitJson.reports?.[0]),
        blog: parseVisitorTypeByRange(splitJson.reports?.[1]),
      };
    } catch (e) {
      console.warn(
        '[admin] 회원·손님 나누기 실패(GA 사용자 범위 측정기준 visitor_type 확인):',
        e instanceof Error ? e.message : String(e)
      );
    }
    const totals = parseTotalsByRange(baseJson.reports?.[0]);
    const blogs = parseTotalsByRange(baseJson.reports?.[1]);
    const periods = Object.fromEntries(
      VISITOR_PERIODS.map((p) => [
        p,
        {
          total: totals[p],
          blog: blogs[p],
          split: split ? { total: split.total[p], blog: split.blog[p] } : null,
        },
      ])
    ) as Record<VisitorPeriod, VisitorSplitInput>;
    return { status: 'ok', periods };
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    console.error('[admin] GA 회원·손님 방문자 조회 실패:', message);
    return { status: 'error', message };
  }
}

// 같은 구간은 10분 동안 GA 를 다시 부르지 않는다('ok' 만 저장) — lib/gaCache.ts
const cached = cacheGaResult(loadGaVisitorSplit, 'ga-visitor-split-v2');

/** 어드민 홈 DAU·WAU·MAU 밑줄 — 관리자만. 결과 모양을 바꾸면 캐시 키(-v2)도 올린다 */
export async function getGaVisitorSplit(
  ranges: Record<VisitorPeriod, Range>
): Promise<GaVisitorSplit> {
  // 관리자 확인은 캐시 밖에서 — 캐시 안에서는 쿠키를 못 읽는다
  await assertAdmin();
  return cached(ranges);
}

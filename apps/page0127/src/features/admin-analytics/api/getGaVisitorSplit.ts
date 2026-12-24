import { assertAdmin } from '@/shared/lib/admin/assertAdmin';
import {
  getCachedGoogleAccessToken,
  missingGoogleConfig,
} from '@/shared/lib/google/serviceAccount';

import { cacheGaResult } from '../lib/gaCache';
import { fetchWithGaRetry } from '../lib/gaRetry';
import {
  firstMetric,
  parseVisitorTypeRows,
  toVisitorSplitRequests,
  type VisitorSplitInput,
} from '../lib/visitorSplit';

import type { GaRow } from '../lib/ga4Reports';

const GA_SCOPE = 'https://www.googleapis.com/auth/analytics.readonly';

export type GaVisitorSplit =
  | ({ status: 'ok' } & VisitorSplitInput)
  | { status: 'unconfigured'; missing: string[] }
  | { status: 'error'; message: string };

type BatchJson = { reports?: { rows?: GaRow[] }[] };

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
 * 하루(KST) 방문자를 GA 에서 회원·손님으로 — lib/visitorSplit.ts 설명 참고.
 * 나누기(split)는 GA 에 visitor_type 측정기준이 등록돼야 되므로, 실패해도 전체·블로그 숫자는 살린다.
 */
async function loadGaVisitorSplit(date: string): Promise<GaVisitorSplit> {
  const propertyId = process.env.GA4_PROPERTY_ID;
  const missing = missingGoogleConfig(propertyId ? [] : ['GA4_PROPERTY_ID']);
  if (!propertyId || missing.length > 0)
    return { status: 'unconfigured', missing };

  try {
    const token = await getCachedGoogleAccessToken([GA_SCOPE]);
    const { base, split } = toVisitorSplitRequests(date);
    // GA 동시 요청 한도 때문에 줄 세워 보낸다(gaCache.ts 설명)
    const baseJson = await runBatch(propertyId, token, base);
    let splitInput: VisitorSplitInput['split'] = null;
    try {
      const splitJson = await runBatch(propertyId, token, split);
      splitInput = {
        total: parseVisitorTypeRows(splitJson.reports?.[0]?.rows),
        blog: parseVisitorTypeRows(splitJson.reports?.[1]?.rows),
      };
    } catch (e) {
      console.warn(
        '[admin] 회원·손님 나누기 실패(GA 사용자 범위 측정기준 visitor_type 확인):',
        e instanceof Error ? e.message : String(e)
      );
    }
    return {
      status: 'ok',
      total: firstMetric(baseJson.reports?.[0]?.rows),
      blog: firstMetric(baseJson.reports?.[1]?.rows),
      split: splitInput,
    };
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    console.error('[admin] GA 회원·손님 방문자 조회 실패:', message);
    return { status: 'error', message };
  }
}

// 같은 날짜는 10분 동안 GA 를 다시 부르지 않는다('ok' 만 저장) — lib/gaCache.ts
const cached = cacheGaResult(loadGaVisitorSplit, 'ga-visitor-split');

/** 어드민 홈 '어제 방문자 — 회원·손님' — 관리자만 */
export async function getGaVisitorSplit(date: string): Promise<GaVisitorSplit> {
  // 관리자 확인은 캐시 밖에서 — 캐시 안에서는 쿠키를 못 읽는다
  await assertAdmin();
  return cached(date);
}

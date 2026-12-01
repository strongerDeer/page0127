import { assertAdmin } from '@/shared/lib/admin/assertAdmin';
import {
  getCachedGoogleAccessToken,
  missingGoogleConfig,
} from '@/shared/lib/google/serviceAccount';

import { type GaRow, HUMAN_FILTER } from '../lib/ga4Reports';
import { fetchWithGaRetry } from '../lib/gaRetry';

import type { DateRange } from '@/shared/lib/admin/dateRange';

const GA_SCOPE = 'https://www.googleapis.com/auth/analytics.readonly';

export type GaUsersCompare =
  | { status: 'ok'; current: number; previous: number }
  | { status: 'unconfigured'; missing: string[] }
  | { status: 'error'; message: string };

/**
 * 이번 주 한눈에 '사람 방문자(GA)' — 두 기간의 사용자 수를 **요청 한 번**으로.
 * dateRanges 를 2개 주면 GA 가 행마다 dateRange 차원(date_range_0/1)을 붙여 돌려준다.
 * 유입분석과 같은 기준(HUMAN_FILTER = 한국 접속)이라 두 화면 숫자가 맞는다.
 */
export async function getGaHumanUsersCompare(
  current: DateRange,
  previous: DateRange
): Promise<GaUsersCompare> {
  await assertAdmin();
  const propertyId = process.env.GA4_PROPERTY_ID;
  const missing = missingGoogleConfig(propertyId ? [] : ['GA4_PROPERTY_ID']);
  if (!propertyId || missing.length > 0)
    return { status: 'unconfigured', missing };

  try {
    const token = await getCachedGoogleAccessToken([GA_SCOPE]);
    const res = await fetchWithGaRetry(() =>
      fetch(
        `https://analyticsdata.googleapis.com/v1beta/properties/${propertyId}:runReport`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            dateRanges: [
              { startDate: current.from, endDate: current.to, name: 'cur' },
              { startDate: previous.from, endDate: previous.to, name: 'prev' },
            ],
            metrics: [{ name: 'activeUsers' }],
            dimensionFilter: HUMAN_FILTER,
          }),
          cache: 'no-store',
        }
      )
    );
    if (!res.ok)
      throw new Error(`GA4 조회 실패 (${res.status}): ${await res.text()}`);
    const json = (await res.json()) as { rows?: GaRow[] };
    const pick = (name: string) =>
      Number(
        json.rows?.find((r) => r.dimensionValues?.[0]?.value === name)
          ?.metricValues?.[0]?.value ?? 0
      );
    return { status: 'ok', current: pick('cur'), previous: pick('prev') };
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    console.error('[admin] GA 사람 방문자 비교 실패:', message);
    return { status: 'error', message };
  }
}

import { assertAdmin } from '@/shared/lib/admin/assertAdmin';
import {
  getCachedGoogleAccessToken,
  missingGoogleConfig,
} from '@/shared/lib/google/serviceAccount';

import {
  type EventTotals,
  parseEventTotals,
  parseLocationTotals,
  toEventTotalsRequest,
  toLocationTotalsRequest,
} from '../lib/eventTimeline';
import { fetchWithGaRetry } from '../lib/gaRetry';

import type { GaRow } from '../lib/ga4Reports';
import type { DateRange } from '@/shared/lib/admin/dateRange';
import type { AnalyticsEvent } from '@/shared/lib/analytics/trackEvent';

const GA_SCOPE = 'https://www.googleapis.com/auth/analytics.readonly';

/** location 별로 나눠 셀 이벤트 하나 — 새 기능 카드의 '공유'(share_click:sentence) */
export type LocationSplit = { event: AnalyticsEvent; locations: string[] };

/** GA runReport 한 번 — 실패하면 던진다 */
const runReport = async (propertyId: string, body: unknown) => {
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
        body: JSON.stringify(body),
        cache: 'no-store',
      }
    )
  );
  if (!res.ok)
    throw new Error(`GA4 조회 실패 (${res.status}): ${await res.text()}`);
  return ((await res.json()) as { rows?: GaRow[] }).rows ?? [];
};

/**
 * 기간 안 이벤트별 횟수·사용자 — GA 요청 하나(+ split 이 있으면 location 별 요청 하나).
 * 실패하거나 GA 설정이 없으면 null: 화면은 DB 숫자만 보여 주고 GA 칸은 "못 불러옴"으로 둔다.
 * location 별 요청만 실패하면 그 줄만 빠진다(0 으로 보이지 않게 — 화면이 '-' 로 그린다).
 */
export async function getGaEventTotals(
  range: DateRange,
  names: AnalyticsEvent[],
  split?: LocationSplit
): Promise<EventTotals | null> {
  await assertAdmin();
  const propertyId = process.env.GA4_PROPERTY_ID;
  const missing = missingGoogleConfig(propertyId ? [] : ['GA4_PROPERTY_ID']);
  if (!propertyId || missing.length > 0) return null;

  const [byName, byLocation] = await Promise.allSettled([
    runReport(propertyId, toEventTotalsRequest(range, names)),
    split && split.locations.length > 0
      ? runReport(
          propertyId,
          toLocationTotalsRequest(range, split.event, split.locations)
        )
      : Promise.resolve(null),
  ]);

  if (byName.status === 'rejected') {
    console.error(
      '[admin] GA4 기능별 이벤트 조회 실패:',
      byName.reason instanceof Error ? byName.reason.message : byName.reason
    );
    return null;
  }
  const totals = parseEventTotals(byName.value, names);
  if (byLocation.status === 'rejected') {
    console.error(
      '[admin] GA4 location 별 이벤트 조회 실패:',
      byLocation.reason instanceof Error
        ? byLocation.reason.message
        : byLocation.reason
    );
    return totals;
  }
  if (!split || !byLocation.value) return totals;
  return {
    ...totals,
    ...parseLocationTotals(byLocation.value, split.event, split.locations),
  };
}

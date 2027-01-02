import { assertAdmin } from '@/shared/lib/admin/assertAdmin';
import {
  type DateRange,
  kstToday,
  listDateKeys,
} from '@/shared/lib/admin/dateRange';
import {
  getCachedGoogleAccessToken,
  missingGoogleConfig,
} from '@/shared/lib/google/serviceAccount';

import {
  parseDailyEvents,
  parseHourlyEvents,
  type TimelineGroup,
  toDailyEventsRequest,
  toHourlyEventsRequest,
} from '../lib/eventTimeline';
import { cacheGaResult } from '../lib/gaCache';
import { fetchWithGaRetry } from '../lib/gaRetry';

import type { GaRow } from '../lib/ga4Reports';

const GA_SCOPE = 'https://www.googleapis.com/auth/analytics.readonly';

export type GaEventTimelineResult =
  | {
      status: 'ok';
      /** 선택 기간 내 날짜(KST) */
      days: string[];
      daily: TimelineGroup[];
      /** 오늘(KST) — 시간 칸의 뒤 24칸 */
      today: string;
      hourly: TimelineGroup[];
    }
  | { status: 'unconfigured'; missing: string[] }
  | { status: 'error'; message: string };

const runReport = async (
  propertyId: string,
  token: string,
  body: ReturnType<typeof toDailyEventsRequest>
): Promise<GaRow[]> => {
  const rows: GaRow[] = [];
  const orderBys = body.dimensions.map(({ name }) => ({
    dimension: { dimensionName: name },
  }));
  for (;;) {
    const res = await fetchWithGaRetry(() =>
      fetch(
        `https://analyticsdata.googleapis.com/v1beta/properties/${propertyId}:runReport`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ ...body, orderBys, offset: rows.length }),
          cache: 'no-store',
        }
      )
    );
    if (!res.ok) {
      throw new Error(`GA4 조회 실패 (${res.status}): ${await res.text()}`);
    }
    const { rows: page = [], rowCount } = (await res.json()) as {
      rows?: GaRow[];
      rowCount?: number;
    };
    rows.push(...page);
    if (rows.length >= (rowCount ?? 0)) return rows;
    if (page.length === 0) {
      throw new Error('GA4 이벤트 조회 결과가 중간에 끊겼습니다.');
    }
  }
};

/** 선택 기간의 날짜별 집계와 어제·오늘 시간대별 집계를 나란히 조회한다. */
async function loadGaEventTimeline(
  range: DateRange,
  today: string
): Promise<GaEventTimelineResult> {
  const propertyId = process.env.GA4_PROPERTY_ID;
  const missing = missingGoogleConfig(propertyId ? [] : ['GA4_PROPERTY_ID']);
  if (!propertyId || missing.length > 0)
    return { status: 'unconfigured', missing };

  const days = listDateKeys(range);
  try {
    const token = await getCachedGoogleAccessToken([GA_SCOPE]);
    const [dailyRows, hourlyRows] = await Promise.all([
      runReport(propertyId, token, toDailyEventsRequest(range)),
      runReport(propertyId, token, toHourlyEventsRequest(today)),
    ]);
    return {
      status: 'ok',
      days,
      daily: parseDailyEvents(dailyRows, days),
      today,
      hourly: parseHourlyEvents(hourlyRows, today),
    };
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    console.error('[admin] GA4 이벤트 현황 조회 실패:', message);
    return { status: 'error', message };
  }
}

// 같은 기간은 10분 동안 GA 를 다시 부르지 않는다('ok' 만 저장) — lib/gaCache.ts.
// now 대신 오늘 날짜(KST)를 넘긴다 — 시각을 넘기면 키가 매번 달라져 캐시가 안 맞는다
const cached = cacheGaResult(
  loadGaEventTimeline,
  'ga-event-timeline-full-range-signup-v2'
);

/** 이벤트 현황 — 관리자만. 실제 조회는 loadGaEventTimeline */
export async function getGaEventTimeline(
  range: DateRange,
  now: Date = new Date()
): Promise<GaEventTimelineResult> {
  // 관리자 확인은 캐시 밖에서 — 캐시 안에서는 쿠키를 못 읽는다
  await assertAdmin();
  return cached(range, kstToday(now));
}

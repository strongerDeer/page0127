import { assertAdmin } from '@/shared/lib/admin/assertAdmin';
import {
  comparableRange,
  type DateRange,
  previousRange,
} from '@/shared/lib/admin/dateRange';
import {
  getCachedGoogleAccessToken,
  missingGoogleConfig,
} from '@/shared/lib/google/serviceAccount';

import {
  type GaRow,
  parseReport,
  type ReportDef,
  type ReportKey,
  REPORTS,
  type ReportTable,
  toRunReportRequest,
  VISIT_METRIC_REPORT_KEYS,
  type VisitMetricComparison,
  type VisitMetricReports,
} from '../lib/ga4Reports';
import { cacheGaResult } from '../lib/gaCache';
import { fetchWithGaRetry, mapWithConcurrency } from '../lib/gaRetry';
import { weekdayDailyReportRange } from '../lib/insights';

const GA_SCOPE = 'https://www.googleapis.com/auth/analytics.readonly';

// batchRunReports 는 한 번에 최대 5개 보고서까지 받는다
const BATCH_SIZE = 5;
// batch 는 한 번에 하나씩 보낸다 — GA "동시 요청" 한도(속성당 약 10개) 대비.
// batch 하나가 보고서 5개라 2개씩 보내면 이 화면 혼자 한도를 거의 다 썼고, 대시보드의 GA 칸·
// 새로고침과 조금만 겹쳐도 429 가 났다(2026-12-01 운영). 1~2초 늦어지는 대신 여유를 남긴다
const BATCH_CONCURRENCY = 1;
const visitMetricKeys = new Set<ReportKey>(VISIT_METRIC_REPORT_KEYS);
const visitMetricDefs = REPORTS.filter(({ key }) => visitMetricKeys.has(key));

export type GaResult =
  | {
      status: 'ok';
      reports: Record<ReportKey, ReportTable>;
      /**
       * 오늘을 제외한 기간과 그 직전 같은 길이 기간의 방문 지표.
       * 오늘만 선택하면 비교할 기간이 없어 null.
       */
      comparison: VisitMetricComparison | null;
    }
  /** 설정이 비었다 — 화면이 빠진 변수 이름을 보여 준다 */
  | { status: 'unconfigured'; missing: string[] }
  | { status: 'error'; message: string };

/**
 * GA4 Data API 로 유입분석 보고서를 한꺼번에 받는다.
 *
 * GA 속성의 동시 요청 한도를 지키기 위해 5개씩 묶은 batch를 순차로 보낸다.
 */
async function loadGaReports(range: DateRange): Promise<GaResult> {
  const propertyId = process.env.GA4_PROPERTY_ID;
  const missing = missingGoogleConfig(propertyId ? [] : ['GA4_PROPERTY_ID']);
  if (missing.length > 0) return { status: 'unconfigured', missing };

  // 증감은 끝난 날끼리 — 오늘이 들면 어제까지로 자른 기간과 그 앞 같은 길이를 견준다
  const comparable = comparableRange(range);
  type Job = {
    period: 'selected' | 'previous' | 'comparable';
    def: ReportDef;
    range: DateRange;
  };
  const jobs: Job[] = REPORTS.map((def) => ({
    period: 'selected',
    def,
    range: def.key === 'humanDaily' ? weekdayDailyReportRange(range) : range,
  }));
  if (comparable) {
    const previous = previousRange(comparable);
    for (const def of visitMetricDefs) {
      jobs.push({ period: 'previous', def, range: previous });
      if (comparable !== range) {
        jobs.push({ period: 'comparable', def, range: comparable });
      }
    }
  }

  const batches: Job[][] = [];
  for (let i = 0; i < jobs.length; i += BATCH_SIZE) {
    batches.push(jobs.slice(i, i + BATCH_SIZE));
  }

  try {
    const token = await getCachedGoogleAccessToken([GA_SCOPE]);
    const responses = await mapWithConcurrency(
      batches,
      BATCH_CONCURRENCY,
      async (batch) => {
        const res = await fetchWithGaRetry(() =>
          fetch(
            `https://analyticsdata.googleapis.com/v1beta/properties/${propertyId}:batchRunReports`,
            {
              method: 'POST',
              headers: {
                Authorization: `Bearer ${token}`,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                requests: batch.map((j) => toRunReportRequest(j.def, j.range)),
              }),
              cache: 'no-store',
            }
          )
        );
        if (!res.ok) {
          // 403 이면 대개 서비스 계정을 GA 속성 "뷰어"로 추가하지 않은 것이다
          throw new Error(`GA4 조회 실패 (${res.status}): ${await res.text()}`);
        }
        const json = (await res.json()) as { reports?: { rows?: GaRow[] }[] };
        const reports = json.reports;
        if (reports?.length !== batch.length) {
          throw new Error('GA4 응답에 요청한 보고서가 누락됐어요.');
        }
        return batch.map(({ period, def }, i) => ({
          period,
          key: def.key,
          table: parseReport(def, reports[i].rows),
        }));
      }
    );
    const entries = responses.flat();
    const tables = (period: Job['period']) =>
      Object.fromEntries(
        entries
          .filter((entry) => entry.period === period)
          .map(({ key, table }) => [key, table])
      );
    const reports = tables('selected') as Record<ReportKey, ReportTable>;
    return {
      status: 'ok',
      reports,
      comparison: comparable
        ? {
            current:
              comparable === range
                ? reports
                : (tables('comparable') as VisitMetricReports),
            previous: tables('previous') as VisitMetricReports,
          }
        : null,
    };
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    console.error('[admin] GA4 보고서 조회 실패:', message);
    return { status: 'error', message };
  }
}

// 같은 기간은 10분 동안 GA 를 다시 부르지 않는다('ok' 만 저장) — lib/gaCache.ts
const cached = cacheGaResult(loadGaReports, 'ga-reports-weekday-history');

/** 유입분석 보고서 — 관리자만. 실제 조회는 loadGaReports */
export async function getGaReports(range: DateRange): Promise<GaResult> {
  // 관리자 확인은 캐시 밖에서 — 캐시 안에서는 쿠키를 못 읽는다
  await assertAdmin();
  return cached(range);
}

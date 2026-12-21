import { summarizeRum, summarizeRumByDay } from '@repo/quality/rum';

import { createAdminClient } from '@/shared/config/supabase/admin';
import { assertAdmin } from '@/shared/lib/admin/assertAdmin';

import { readMeasurementHistory } from '../lib/measurementHistory';
import { readRumSamples, RUM_WINDOW_DAYS } from './readRumSamples';

import type {
  RumDailyPoint,
  RumMetricName,
  RumMetricSummary,
} from '@repo/quality/rum';
import type { QualityRecord } from '@repo/quality/types';

export type FieldHistoryRow = {
  period_end: string;
  metric: string;
  p75: number | null;
  good: number | null;
};

// 일별 추세로 보여줄 지표. LCP가 로딩 체감을 가장 잘 대표하고 표본도 가장 많다
// (CLS·INP는 브라우저 지원이 갈려 선이 자주 끊긴다).
const RUM_TREND_METRIC: RumMetricName = 'lcp';

export type RumWindow = {
  windowDays: number;
  /** 상한에 걸려 창 전체를 못 읽었는가. true면 "최근 N건 기준"으로 읽어야 한다. */
  truncated: boolean;
  partial?: Awaited<ReturnType<typeof readRumSamples>>['partial'];
  /** 표본이 있는 지표만 담긴다. 없는 지표는 아예 빠진다(0으로 채우지 않는다). */
  summaries: RumMetricSummary[];
  routes?: { route: string; summary: RumMetricSummary }[];
  /** LCP 일별 p75. 표본이 있는 날만 들어간다 — 빈 날은 선을 잇지 않는다. */
  trendMetric: RumMetricName;
  trend: RumDailyPoint[];
};

export type QualityDashboard = {
  latest: QualityRecord | null;
  /** 저장된 리포트가 실제로 비교한 직전 실행. */
  previous: QualityRecord | undefined;
  /** 날짜별 마지막 실행. 그리드와 추세 그래프에 쓰며 오래된 순으로 정렬한다. */
  records: QualityRecord[];
  fieldHistory: FieldHistoryRow[];
  /**
   * 자체 RUM 집계. **null은 "조회 실패"이지 "샘플 0건"이 아니다.** 둘을 같은 값으로
   * 뭉개면 DB가 죽은 상태가 "아직 방문자가 없음"으로 보인다.
   */
  rum: RumWindow | null;
};

export async function getQualityDashboard(): Promise<QualityDashboard> {
  await assertAdmin();
  const supabase = createAdminClient();

  const [measurements, historyRes, rumRes] = await Promise.all([
    readMeasurementHistory(async (from, to) => {
      const { data, error } = await supabase
        .from('quality_records')
        .select('record')
        .order('measured_at', { ascending: false })
        .order('id', { ascending: false })
        .range(from, to);
      if (error) {
        console.error('[admin] quality_records 조회 실패:', error.message);
        return [];
      }
      return (data ?? []).map((row) => row.record as QualityRecord);
    }),
    supabase
      .from('quality_field_history')
      .select('period_end, metric, p75, good')
      .order('period_end', { ascending: true }),
    readRumSamples(supabase).catch((error: unknown) => {
      // 한 페이지라도 실패하면 일부만으로 판정하지 않는다. 나머지 리포트는 유지한다.
      console.error('[admin] rum_samples 조회 실패:', error);
      return null;
    }),
  ]);

  if (historyRes.error)
    console.error('[admin] field_history 조회 실패:', historyRes.error.message);
  const rumRows = rumRes?.rows;

  return {
    ...measurements,
    fieldHistory: (historyRes.data as FieldHistoryRow[]) ?? [],
    rum: rumRows
      ? {
          windowDays: RUM_WINDOW_DAYS,
          truncated: Boolean(rumRes.partial),
          partial: rumRes.partial,
          summaries: summarizeRum(rumRows),
          routes: routeLcp(rumRows),
          trendMetric: RUM_TREND_METRIC,
          trend: summarizeRumByDay(
            rumRows.map((row) => ({ ...row, receivedAt: row.received_at })),
            RUM_TREND_METRIC
          ),
        }
      : null,
  };
}

// 저장 당시 익명화한 경로별로 한 번씩만 집계한다. 이전에 합쳐진 경로는 소급 분리할 수 없다.
function routeLcp(
  rows: { route: string; metric: RumMetricName; value: number }[]
) {
  const groups = new Map<string, typeof rows>();
  for (const row of rows) {
    if (row.metric !== 'lcp' || !row.route || row.route.startsWith('/admin'))
      continue;
    const group = groups.get(row.route) ?? [];
    group.push(row);
    groups.set(row.route, group);
  }
  return Array.from(groups, ([route, items]) =>
    summarizeRum(items).map((summary) => ({ route, summary }))
  )
    .flat()
    .sort((a, b) => b.summary.count - a.summary.count);
}

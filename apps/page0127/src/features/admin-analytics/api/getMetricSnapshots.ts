import { createAdminClient } from '@/shared/config/supabase/admin';
import { assertAdmin } from '@/shared/lib/admin/assertAdmin';

import type { DateRange } from '@/shared/lib/admin/dateRange';
import type { BlogIndexPayload } from '@/shared/lib/metric-snapshots/blogIndex';
import type { ClarityPayload } from '@/shared/lib/metric-snapshots/clarity';

/**
 * 크론(/api/cron/collect-metrics)이 쌓은 외부 지표 읽기. 어드민 화면은 외부 API 대신 이것만 읽는다.
 * 실패하면 null — "숫자 0"과 구별해 화면이 안내를 띄운다.
 */

export type ClarityDay = { date: string; payload: ClarityPayload };

/** 기간 안 Clarity 하루치들, 날짜 오름차순 */
export async function getClarityDays(
  range: Pick<DateRange, 'from' | 'to'>
): Promise<ClarityDay[] | null> {
  await assertAdmin();
  const { data, error } = await createAdminClient()
    .from('admin_metric_snapshots')
    .select('metric_date, payload')
    .eq('source', 'clarity')
    .gte('metric_date', range.from)
    .lte('metric_date', range.to)
    .order('metric_date');
  if (error) {
    console.error('[admin] Clarity 스냅샷 조회 실패:', error.message);
    return null;
  }
  return (data ?? []).map((r) => ({
    date: r.metric_date as string,
    payload: r.payload as ClarityPayload,
  }));
}

/** 가장 최근 색인 검사 결과. 아직 한 번도 안 돌았으면 { payload: null } */
export async function getLatestBlogIndex(): Promise<{
  date: string | null;
  payload: BlogIndexPayload | null;
} | null> {
  await assertAdmin();
  const { data, error } = await createAdminClient()
    .from('admin_metric_snapshots')
    .select('metric_date, payload')
    .eq('source', 'blog_index')
    .order('metric_date', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) {
    console.error('[admin] 색인 스냅샷 조회 실패:', error.message);
    return null;
  }
  return data
    ? {
        date: data.metric_date as string,
        payload: data.payload as BlogIndexPayload,
      }
    : { date: null, payload: null };
}

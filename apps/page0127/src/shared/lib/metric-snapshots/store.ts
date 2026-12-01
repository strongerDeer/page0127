import { createAdminClient } from '@/shared/config/supabase/admin';

import 'server-only';

/**
 * 외부 지표 하루 스냅샷 저장소 — admin_metric_snapshots (20261201002000).
 *
 * 크론만 쓴다(사용자 세션 없음 → service_role). 어드민 화면 쪽 읽기는
 * features/admin-analytics/api/getMetricSnapshots.ts 가 assertAdmin 뒤에 한다.
 */
export type SnapshotSource = 'clarity' | 'blog_index';

/** 같은 (source, 날짜)는 덮어쓴다 — 크론을 손으로 다시 돌려도 한 줄 */
export async function saveSnapshot(
  source: SnapshotSource,
  metricDate: string,
  payload: unknown
): Promise<void> {
  const { error } = await createAdminClient()
    .from('admin_metric_snapshots')
    .upsert(
      { source, metric_date: metricDate, payload },
      { onConflict: 'source,metric_date' }
    );
  if (error) throw new Error(`스냅샷 저장 실패(${source}): ${error.message}`);
}

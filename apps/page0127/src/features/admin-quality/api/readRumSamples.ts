import type { createAdminClient } from '@/shared/config/supabase/admin';
import type { RumMetricName } from '@repo/quality/rum';

export const RUM_WINDOW_DAYS = 28;
const ROW_CAP = 10_000;
const PAGE_SIZE = 1_000;

type Sample = {
  id: number;
  received_at: string;
  metric: RumMetricName;
  value: number;
  route: string;
};

/** 전체 건수는 첫 응답에서만 센다. API의 한 페이지 상한과 집계 상한은 별개다. */
export async function readRumSamples(
  client: ReturnType<typeof createAdminClient>,
  now = Date.now()
) {
  const since = new Date(now - RUM_WINDOW_DAYS * 86_400_000).toISOString();
  const until = new Date(now).toISOString();
  const rows: Sample[] = [];
  const seen = new Set<number>();
  let total = 0;

  do {
    const last = rows.at(-1);
    const query = client
      .from('quality_rum_samples')
      .select(
        'id, metric, value, received_at, route',
        last ? {} : { count: 'exact' }
      )
      .eq('env', 'production')
      .gte('received_at', since)
      .lt('received_at', until)
      .order('received_at', { ascending: false })
      .order('id', { ascending: false })
      .limit(Math.min(PAGE_SIZE, ROW_CAP - rows.length));

    if (last) {
      // 같은 시각에 여러 지표가 들어온다. DB의 마이크로초를 JS Date로 반올림하지 않는다.
      const at = last.received_at;
      query.or(
        `received_at.lt.${at},and(received_at.eq.${at},id.lt.${last.id})`
      );
    }
    const { data, error, count } = await query;
    if (error) throw error;
    if (!last) {
      if (count === null || !Number.isSafeInteger(count) || count < 0)
        throw new Error('실사용 표본 수 확인 실패');
      total = count;
    }
    if (!data || (!data.length && rows.length < total))
      throw new Error('실사용 표본 페이지 누락');
    for (const row of data as Sample[]) {
      if (!Number.isSafeInteger(row.id) || seen.has(row.id))
        throw new Error('실사용 표본 식별자 오류 또는 중복');
      seen.add(row.id);
      rows.push(row);
    }
    if (rows.length > total) throw new Error('실사용 표본 수 불일치');
  } while (rows.length < Math.min(total, ROW_CAP));

  return {
    rows,
    partial:
      total > rows.length
        ? {
            total,
            included: rows.length,
            oldest: rows[rows.length - 1].received_at,
            newest: rows[0].received_at,
          }
        : null,
  };
}

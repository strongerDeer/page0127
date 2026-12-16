import { createAdminClient } from '@/shared/config/supabase/admin';
import { assertAdmin } from '@/shared/lib/admin/assertAdmin';

import type { BingoMetrics, Edition } from '@/entities/reader-bingo/moments';

export async function loadBingoAdmin(requested: number) {
  await assertAdmin();
  const db = createAdminClient();
  const { data, error } = await db
    .from('bingo_editions')
    .select('version,title,labels,created_at')
    .order('version', { ascending: false });
  const editions = data as Edition[] | null;
  if (error || !editions?.length) return null;
  const selected =
    editions.find((row) => row.version === requested) ?? editions[0];
  const result = await db.rpc('bingo_metrics', { p_version: selected.version });
  if (result.error || !result.data) return null;
  return {
    selected,
    editions: editions.map(({ version, created_at }) => ({
      version,
      created_at,
    })),
    metrics: result.data as BingoMetrics,
  };
}

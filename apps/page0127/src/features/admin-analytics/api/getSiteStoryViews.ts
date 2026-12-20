import { createAdminClient } from '@/shared/config/supabase/admin';
import { assertAdmin } from '@/shared/lib/admin/assertAdmin';

import type { SiteStoryViews } from '../lib/siteStoryViews';
import type { DateRange } from '@/shared/lib/admin/dateRange';

export async function getSiteStoryViews(
  range: DateRange
): Promise<SiteStoryViews> {
  await assertAdmin();
  try {
    const { data, error } = await createAdminClient().rpc('read_story_views', {
      p_from: range.from,
      p_to: range.to,
    });
    if (
      error ||
      !data ||
      !data.counts ||
      typeof data.counts !== 'object' ||
      Array.isArray(data.counts) ||
      !Object.values(data.counts).every(
        (n) => typeof n === 'number' && Number.isSafeInteger(n) && n >= 0
      )
    )
      return { status: 'error' };
    if (data.started === null) return { status: 'before' };
    if (
      typeof data.started !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}$/.test(data.started)
    )
      return { status: 'error' };
    if (range.to < data.started)
      return { status: 'before', started: data.started };
    return { status: 'ok', started: data.started, counts: data.counts };
  } catch {
    return { status: 'error' };
  }
}

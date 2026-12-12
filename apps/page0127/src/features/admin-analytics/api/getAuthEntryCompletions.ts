import { fetchAll } from '@/shared/api/fetchAll';
import { createAdminClient } from '@/shared/config/supabase/admin';
import { assertAdmin } from '@/shared/lib/admin/assertAdmin';
import { type DateRange, toUtcBounds } from '@/shared/lib/admin/dateRange';
import {
  getAdminUserIds,
  toInFilter,
} from '@/shared/lib/admin/getAdminUserIds';

import {
  type AuthEntryEventRow,
  groupAuthEntryPages,
} from '../lib/authEntryCompletions';

export async function getAuthEntryCompletions(range: DateRange) {
  await assertAdmin();
  const supabase = createAdminClient();
  const { gte, lt } = toUtcBounds(range);
  const excluded = await getAdminUserIds();
  const rows = await fetchAll<AuthEntryEventRow>((from, to) => {
    let query = supabase
      .from('auth_entry_events')
      .select('page_path, kind')
      .gte('created_at', gte)
      .lt('created_at', lt);
    if (excluded.length > 0)
      query = query.not('user_id', 'in', toInFilter(excluded));
    return query.order('created_at').order('id').range(from, to);
  }, 'auth-entry-completions');
  return rows && groupAuthEntryPages(rows);
}

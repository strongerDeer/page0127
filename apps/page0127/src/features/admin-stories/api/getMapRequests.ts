import { createAdminClient } from '@/shared/config/supabase/admin';
import { assertAdmin } from '@/shared/lib/admin/assertAdmin';

import 'server-only';

export async function getMapRequests() {
  await assertAdmin();
  const { data, error } = await createAdminClient()
    .from('story_map_request_counts')
    .select('isbn, title, author, publisher, requests, status, slug')
    .order('requests', { ascending: false })
    .order('last_requested_at', { ascending: false })
    .limit(100);
  return error ? null : data;
}

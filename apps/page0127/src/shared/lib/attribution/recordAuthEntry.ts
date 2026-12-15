import { createAdminClient } from '@/shared/config/supabase/admin';

import type { AuthEntry, AuthEntryCompletion } from './authEntry';

import 'server-only';

export const recordAuthEntry = async (
  userId: string,
  entry: AuthEntry,
  kind: AuthEntryCompletion
): Promise<void> => {
  try {
    const { error } = await createAdminClient()
      .from('auth_entry_events')
      .insert({
        user_id: userId,
        kind,
        source: entry.source,
        page_path: entry.pagePath,
      });
    if (error && !(kind === 'signup_completed' && error.code === '23505')) {
      console.error('[auth-entry] 완료 기록 실패:', error.message);
    }
  } catch (error) {
    console.error('[auth-entry] 완료 기록 실패:', error);
  }
};

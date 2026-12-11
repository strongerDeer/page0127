import { cache } from 'react';

import { createAdminClient } from '@/shared/config/supabase/admin';
import { getAdminEmails, isAdminEmail } from '@/shared/lib/admin/config';

import 'server-only';

export const ROOM_ACCESS_MESSAGE = '아직 자라는 서재를 이용할 수 없어요.';

type Viewer = { id: string; email?: string | null };

export const canAccessGrowingLibrary = cache(async (viewer: Viewer | null) => {
  if (!viewer) return false;
  if (isAdminEmail(viewer.email, getAdminEmails())) return true;

  try {
    const { data, error } = await createAdminClient()
      .from('profiles')
      .select('is_test')
      .eq('id', viewer.id)
      .maybeSingle();
    return !error && data?.is_test === true;
  } catch {
    return false;
  }
});

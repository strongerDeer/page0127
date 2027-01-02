'use server';

import { revalidatePath } from 'next/cache';

import { createClient } from '@/shared/config/supabase/server';
import { getCurrentUser } from '@/shared/lib/auth/getCurrentUser';
import { isDemoUser } from '@/shared/lib/demo/demoAccount';

import type { LibraryProgressVisibility } from '@/entities/profile/model/libraryProgress';

export async function setLibraryProgressVisibility(
  kind: keyof LibraryProgressVisibility,
  enabled: boolean
) {
  if ((kind !== 'goal' && kind !== 'bingo') || typeof enabled !== 'boolean')
    return false;
  const user = await getCurrentUser();
  if (!user || isDemoUser(user)) return false;

  const client = await createClient();
  const { data, error } = await client.rpc(
    'set_my_library_progress_visibility',
    {
      p_kind: kind,
      p_enabled: enabled,
    }
  );
  if (error || data !== true) return false;
  revalidatePath('/settings');
  return true;
}

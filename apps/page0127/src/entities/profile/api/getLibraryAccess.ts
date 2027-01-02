import { cache } from 'react';

import { createClient } from '@/shared/config/supabase/server';

import type { LibraryProgressVisibility } from '../model/libraryProgress';
import type { ReadingGoal } from '../types';

import 'server-only';

// Request-local only: visibility depends on the session and a live follow row.
export const canReadPrivateLibrary = cache(async (ownerId: string) => {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('can_view_library', { p_owner: ownerId });
  return !error && data === true;
});

export const getLibraryFollowRequest = cache(async (ownerId: string, viewerId: string) => {
  const supabase = await createClient();
  const { data } = await supabase
    .from('library_follow_requests')
    .select('created_at')
    .eq('following_id', ownerId)
    .eq('follower_id', viewerId)
    .maybeSingle();
  return Boolean(data);
});

export const getOwnReadingGoal = cache(async (ownerId: string) => {
  const supabase = await createClient();
  const { data } = await supabase.rpc('get_private_library_goal', { p_owner: ownerId });
  return data as ReadingGoal | null;
});

export async function getMyLibraryProgressVisibility(): Promise<LibraryProgressVisibility | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('get_my_library_progress_visibility');
  if (error || !data) return null;
  return { goal: data.goal === true, bingo: data.bingo === true };
}

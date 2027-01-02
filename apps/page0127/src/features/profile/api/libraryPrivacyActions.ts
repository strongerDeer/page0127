'use server';

import { revalidatePath } from 'next/cache';

import { createAdminClient } from '@/shared/config/supabase/admin';
import { createClient } from '@/shared/config/supabase/server';
import { DEMO_READ_ONLY_MESSAGE, isDemoUser } from '@/shared/lib/demo/demoAccount';

import { isLibraryPrivacyEnabled } from '@/entities/profile/api/libraryPrivacyEnabled';

type Result = { ok: true } | { ok: false; message: string };
const failed = (message: string): Result => ({ ok: false, message });
const PEOPLE_PAGE_SIZE = 24;

export const readLibraryPeople = async (
  kind: 'requests' | 'followers',
  offset: number
) => {
  if (
    !Number.isSafeInteger(offset) || offset < 0 ||
    (kind !== 'requests' && kind !== 'followers')
  ) return null;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user || user.is_anonymous) return null;
  const { data, error } = await supabase
    .from(kind === 'requests' ? 'library_follow_requests' : 'follows')
    .select('follower_id')
    .eq('following_id', user.id)
    .order('created_at', { ascending: false })
    .order('follower_id')
    .range(offset, offset + PEOPLE_PAGE_SIZE);
  if (error || !data) return null;
  const ids = data.slice(0, PEOPLE_PAGE_SIZE).map(({ follower_id }) => follower_id);
  if (!ids.length) return { people: [], hasMore: false };
  const { data: profiles, error: profilesError } = await supabase
    .from('profiles').select('id, nickname, username').in('id', ids);
  if (profilesError || !profiles) return null;
  const byId = new Map(profiles.map((profile) => [profile.id, profile]));
  return {
    people: ids.map((id) => ({
      id,
      name: byId.get(id)?.nickname || byId.get(id)?.username || '독자',
    })),
    hasMore: data.length > PEOPLE_PAGE_SIZE,
  };
};

export const setLibraryPrivacy = async (isPrivate: boolean): Promise<Result> => {
  if (typeof isPrivate !== 'boolean') return failed('공개 범위를 선택해 주세요.');
  if (isPrivate && !isLibraryPrivacyEnabled()) return failed('비공개 설정을 아직 사용할 수 없어요.');
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user || user.is_anonymous) return failed('로그인이 필요해요.');
  if (isDemoUser(user)) return failed(DEMO_READ_ONLY_MESSAGE);

  const { error } = await createAdminClient().rpc('set_library_private', {
    p_owner: user.id,
    p_private: isPrivate,
  });
  if (error) return failed('서재 공개 설정을 저장하지 못했어요.');
  const { data } = await supabase.from('profiles').select('username').eq('id', user.id).maybeSingle();
  if (data?.username) revalidatePath(`/${encodeURIComponent(data.username)}`, 'layout');
  revalidatePath('/settings');
  revalidatePath('/sitemap.xml');
  return { ok: true };
};

export const resolveLibraryRequest = async (
  followerId: string,
  approve: boolean
): Promise<Result> => {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user || user.is_anonymous) return failed('로그인이 필요해요.');
  if (isDemoUser(user)) return failed(DEMO_READ_ONLY_MESSAGE);
  const { data, error } = await supabase.rpc('resolve_library_follow', {
    p_follower: followerId,
    p_approve: approve,
  });
  if (error || data !== true) return failed('요청을 처리하지 못했어요. 목록을 새로고침해 주세요.');
  revalidatePath('/settings');
  return { ok: true };
};

export const removeLibraryFollower = async (followerId: string): Promise<Result> => {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user || user.is_anonymous) return failed('로그인이 필요해요.');
  if (isDemoUser(user)) return failed(DEMO_READ_ONLY_MESSAGE);
  const { error } = await supabase.from('follows').delete()
    .eq('following_id', user.id).eq('follower_id', followerId);
  if (error) return failed('팔로워를 삭제하지 못했어요.');
  revalidatePath('/settings');
  return { ok: true };
};

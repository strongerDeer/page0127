import type { SupabaseClient } from '@supabase/supabase-js';

export type FollowCounts = {
  followers_count: number;
  following_count: number;
};

type FollowStatsRow = {
  user_id: string;
  followers_count: number | string | null;
  following_count: number | string | null;
};

const ZERO: FollowCounts = { followers_count: 0, following_count: 0 };

/**
 * get_follow_counts 함수 행 → user_id 별 숫자 맵.
 * COUNT(*) 는 bigint 라 문자열로 올 수도 있어 Number 로 맞춘다.
 */
export const toFollowCountMap = (
  rows: FollowStatsRow[] | null | undefined
): Map<string, FollowCounts> =>
  new Map(
    (rows ?? []).map((row) => [
      row.user_id,
      {
        followers_count: Number(row.followers_count) || 0,
        following_count: Number(row.following_count) || 0,
      },
    ])
  );

export const pickFollowCounts = (
  map: Map<string, FollowCounts>,
  userId: string
): FollowCounts => map.get(userId) ?? ZERO;

/**
 * 여러 사용자의 팔로워/팔로잉 수를 한 번에 읽는다 (팔로워·팔로잉 목록 카드용).
 * 실패해도 목록 자체는 보여야 하므로 빈 맵(= 0)으로 돌린다.
 */
export async function getFollowCountMap(
  supabase: SupabaseClient,
  userIds: string[]
): Promise<Map<string, FollowCounts>> {
  if (userIds.length === 0) return new Map();
  const { data } = await supabase.rpc('get_follow_counts', {
    p_user_ids: userIds,
  });
  return toFollowCountMap(data as FollowStatsRow[] | null);
}

/**
 * 한 사람의 팔로워/팔로잉 수 (서재 첫 화면·/api/follows/:id/stats 용).
 *
 * 숫자는 SECURITY DEFINER 함수 get_follow_counts 로만 읽는다.
 * follows 를 직접 세면 RLS(내가 낀 행만, 2026-11-23) 때문에 남의 숫자가 0 이 되고,
 * 예전 user_follow_stats 뷰는 auth.users 를 통째로 노출해서 2026-12-07 에 교체했다.
 * 실패는 error 로 돌려 호출하는 쪽이 처리 방식을 고르게 한다.
 */
export async function getFollowCounts(
  supabase: SupabaseClient,
  userId: string
): Promise<{ data: FollowCounts | null; error: unknown }> {
  const { data, error } = await supabase.rpc('get_follow_counts', {
    p_user_ids: [userId],
  });
  if (error) return { data: null, error };
  return {
    data: pickFollowCounts(
      toFollowCountMap(data as FollowStatsRow[] | null),
      userId
    ),
    error: null,
  };
}

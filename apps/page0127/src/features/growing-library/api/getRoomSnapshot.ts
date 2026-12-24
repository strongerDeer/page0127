import { createAdminClient } from '@/shared/config/supabase/admin';

import { roomSnapshotUrls } from '../model/roomSnapshot';

import type { RoomSnapshotUrls } from '../model/roomSnapshot';

import 'server-only';

export type RoomSnapshot = { key: string | null; urls: RoomSnapshotUrls | null };

const EMPTY: RoomSnapshot = { key: null, urls: null };

/**
 * 저장해 둔 방 사진. 꾸미기 조회(getPublishedRoomAppearance)와 따로 둔 이유:
 * 사진 열이 없거나(마이그레이션 전) 조회가 실패해도 방 스타일·소품은 그대로 보여야 한다.
 * 사진은 비공개 책을 가린 방문자용이라 누구에게 보여 줘도 된다(서버가 주인 프로필을 찾은 뒤에만 부른다).
 */
export const getRoomSnapshot = async (ownerId: string): Promise<RoomSnapshot> => {
  try {
    const { data, error } = await createAdminClient()
      .from('room_appearance')
      .select('snapshot_key, snapshot_at')
      .eq('user_id', ownerId)
      .maybeSingle();
    if (error || !data) return EMPTY;
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    return {
      key: typeof data.snapshot_key === 'string' ? data.snapshot_key : null,
      urls: supabaseUrl ? roomSnapshotUrls(supabaseUrl, ownerId, data.snapshot_at) : null,
    };
  } catch {
    return EMPTY;
  }
};

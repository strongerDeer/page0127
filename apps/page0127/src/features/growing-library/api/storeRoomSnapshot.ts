import { createAdminClient } from '@/shared/config/supabase/admin';

import { ROOM_SNAPSHOT_BUCKET, roomSnapshotPath } from '../model/roomSnapshot';

import type { RoomSnapshotKind } from '../model/roomSnapshot';

import 'server-only';

/**
 * 방 사진 두 장을 주인 폴더에 덮어쓰고, 열쇠·시각을 room_appearance 에 남긴다.
 * 액션이 로그인·체험 계정·파일 모양을 확인한 뒤에만 부른다(service_role).
 * 파일 이름은 늘 같고(thumb.webp·wide.webp) 주소 뒤 ?v=저장 시각 으로 캐시를 깬다.
 */
export const storeRoomSnapshot = async (
  userId: string,
  key: string,
  files: Record<RoomSnapshotKind, File>
): Promise<boolean> => {
  try {
    const admin = createAdminClient();
    const bucket = admin.storage.from(ROOM_SNAPSHOT_BUCKET);
    for (const kind of ['thumb', 'wide'] as const) {
      const { error } = await bucket.upload(roomSnapshotPath(userId, kind), files[kind], {
        upsert: true,
        contentType: files[kind].type,
        cacheControl: '31536000',
      });
      if (error) {
        console.error('방 사진 올리기 실패:', error.message);
        return false;
      }
    }
    const { error } = await admin
      .from('room_appearance')
      .upsert(
        { user_id: userId, snapshot_key: key, snapshot_at: new Date().toISOString() },
        { onConflict: 'user_id', defaultToNull: false }
      );
    if (!error) return true;
    console.error('방 사진 기록 실패:', error.code);
  } catch {
    console.error('방 사진 저장 연결 실패');
  }
  return false;
};

import { createAdminClient } from '@/shared/config/supabase/admin';

import type { AvatarGender } from '../config/sceneAssets';
import type { RoomAvatarLook } from '../model/roomAvatarLook';
import type { RoomDecor } from '../model/roomDecor';
import type { RoomStyle } from '../model/roomStyle';

import 'server-only';

type AppearancePatch =
  | { style: RoomStyle }
  | { avatar: AvatarGender }
  | { avatar_look: RoomAvatarLook }
  | { decor: RoomDecor };

/** Call only after the action authenticates the user and validates its patch. */
export const writeRoomAppearance = async (
  userId: string,
  patch: AppearancePatch
): Promise<boolean> => {
  try {
    const { error } = await createAdminClient()
      .from('room_appearance')
      .upsert(
        { user_id: userId, ...patch },
        { onConflict: 'user_id', defaultToNull: false }
      );
    if (!error) return true;
    console.error('서재 꾸미기 저장 실패:', error.code);
  } catch {
    console.error('서재 꾸미기 저장 연결 실패');
  }
  return false;
};

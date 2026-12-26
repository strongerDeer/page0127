import type { AvatarGender } from '../config/sceneAssets';

type RoomEntry = {
  openDecorOnLoad?: boolean;
  hasSettings: boolean;
  visitorView?: boolean;
  canEditAvatar: boolean;
  roomAvatar?: AvatarGender | null;
};

export function initialRoomPanel({
  openDecorOnLoad,
  hasSettings,
  visitorView,
  canEditAvatar,
  roomAvatar,
}: RoomEntry) {
  // 소품 바로가기는 아직 아바타가 없는 경우에도 우선한다.
  if (openDecorOnLoad)
    return {
      panel: hasSettings ? 'settings' : 'decor',
      section: 'decor',
    } as const;
  if (hasSettings && !visitorView && canEditAvatar && roomAvatar === null)
    return { panel: 'settings', section: 'avatar' } as const;
  return { panel: null, section: 'style' } as const;
}

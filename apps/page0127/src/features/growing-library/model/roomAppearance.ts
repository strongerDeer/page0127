import { readRoomAvatarLook, ROOM_AVATAR_LOOK_KEY } from './roomAvatarLook';
import { readRoomDecor, ROOM_DECOR_METADATA_KEY } from './roomDecor';
import {
  DEFAULT_ROOM_STYLE,
  isRoomAvatar,
  isRoomStyle,
  ROOM_AVATAR_METADATA_KEY,
  ROOM_STYLE_METADATA_KEY,
} from './roomStyle';

import type { AvatarGender } from '../config/sceneAssets';
import type { RoomAvatarLook } from './roomAvatarLook';
import type { RoomDecor, ShelfOrder } from './roomDecor';
import type { RoomStyle } from './roomStyle';

export type RoomSettingsChanges = {
  style?: RoomStyle;
  shelfOrder?: ShelfOrder;
  avatar?: { gender: AvatarGender; look: RoomAvatarLook };
  decor?: RoomDecor;
};

export const parseRoomAppearance = (
  row?: {
    style?: unknown;
    avatar?: unknown;
    avatar_look?: unknown;
    decor?: unknown;
  } | null
) => ({
  style: isRoomStyle(row?.style) ? row.style : DEFAULT_ROOM_STYLE,
  avatar: isRoomAvatar(row?.avatar) ? row.avatar : null,
  avatarLook: readRoomAvatarLook(row?.avatar_look),
  decor: readRoomDecor(row?.decor),
});

export const readLegacyRoomAppearance = (metadata: Record<string, unknown>) => {
  const values = {
    style: metadata[ROOM_STYLE_METADATA_KEY],
    avatar: metadata[ROOM_AVATAR_METADATA_KEY],
    avatar_look: metadata[ROOM_AVATAR_LOOK_KEY],
    decor: metadata[ROOM_DECOR_METADATA_KEY],
  };
  return Object.values(values).some((value) => value != null)
    ? parseRoomAppearance(values)
    : null;
};

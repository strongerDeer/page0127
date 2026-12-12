import type { AvatarGender } from '../config/sceneAssets';

export const ROOM_STYLE_METADATA_KEY = 'growing_library_style';
export const ROOM_AVATAR_METADATA_KEY = 'growing_library_avatar';
export const DEFAULT_ROOM_STYLE = 'blue';

export const ROOM_AVATAR_OPTIONS = [
  { id: 'man', label: '남성' },
  { id: 'woman', label: '여성' },
] as const;

export const isRoomAvatar = (value: unknown): value is AvatarGender =>
  ROOM_AVATAR_OPTIONS.some(({ id }) => id === value);

export const readRoomAvatar = (
  metadata?: Record<string, unknown>
): AvatarGender | null => {
  const saved = metadata?.[ROOM_AVATAR_METADATA_KEY];
  return isRoomAvatar(saved) ? saved : null;
};

export const ROOM_STYLE_OPTIONS = [
  { id: 'blue', label: '블루' },
  { id: 'brown', label: '브라운' },
] as const;

export type RoomStyle = (typeof ROOM_STYLE_OPTIONS)[number]['id'];

export const isRoomStyle = (value: unknown): value is RoomStyle =>
  ROOM_STYLE_OPTIONS.some(({ id }) => id === value);

export const readRoomStyle = (
  metadata?: Record<string, unknown>
): RoomStyle => {
  const saved = metadata?.[ROOM_STYLE_METADATA_KEY];
  return isRoomStyle(saved) ? saved : DEFAULT_ROOM_STYLE;
};

export const WALNUT_ROOM = {
  src: '/images/library-preview/room-walnut-day-detail-v2.webp',
  diffuse: '/images/library-preview/room-walnut-diffuse-v1.webp',
  sunlightSoftening:
    '/images/library-preview/room-walnut-sun-softening-v2.webp',
  // 원화의 바깥 창틀 폭과 유리 높이를 블루 창에 맞춘다.
  windowAlignment: { widthScale: 1.012, offsetY: 1.15 },
};

export const BLUE_ROOM = {
  src: '/images/library-preview/room-blue-day-detail-v2.webp',
  diffuse: '/images/library-preview/room-blue-diffuse-v1.webp',
  sunlightSoftening: '/images/library-preview/room-blue-sun-softening-v2.webp',
};

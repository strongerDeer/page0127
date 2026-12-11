import { SPRING_OUTFIT_THEME } from './roomTheme';

import type { BackgroundSeason } from '../config/backgrounds';
import type { AvatarGender } from '../config/sceneAssets';
import type { RoomTheme } from './roomTheme';

export const ROOM_AVATAR_LOOK_KEY = 'growing_library_avatar_look';

export const AVATAR_HAIRSTYLES = {
  woman: [
    { id: 'blunt-bob', label: '똑단발' },
    { id: 'bob', label: '웨이브 단발' },
    { id: 'long', label: '긴 생머리' },
    { id: 'waves', label: '긴 웨이브' },
    { id: 'default', label: '낮은 번' },
    { id: 'high-bun', label: '높은 번' },
    { id: 'pony', label: '포니테일' },
  ],
  man: [
    { id: 'default', label: '댄디컷' },
    { id: 'part', label: '가르마펌' },
    { id: 'curl', label: '쉐도우펌' },
    { id: 'two-block', label: '투블럭' },
    { id: 'buzz', label: '스포츠 머리' },
    { id: 'regent', label: '리젠트컷' },
    { id: 'long', label: '장발' },
  ],
} as const;

export type AvatarHairstyle =
  (typeof AVATAR_HAIRSTYLES)[AvatarGender][number]['id'];

export const AVATAR_HAIR_COLORS = [
  { id: 'natural-black', label: '자연 흑색', swatch: '#2f241f' },
  { id: 'dark-brown', label: '다크 브라운', swatch: '#52362a' },
  { id: 'chestnut', label: '체스트넛', swatch: '#7c4d37' },
  { id: 'bleach-blonde', label: '백금발', swatch: '#dccfb4' },
] as const;

export type AvatarHairColor = (typeof AVATAR_HAIR_COLORS)[number]['id'];

const readHairColor = (value: unknown): AvatarHairColor =>
  AVATAR_HAIR_COLORS.find(({ id }) => id === value)?.id ?? 'natural-black';

export const AVATAR_OUTFITS = [
  { id: 'season', label: '계절에 맞춰 입기' },
  { id: 'spring', label: '연두 가디건' },
  { id: 'summer', label: '반팔과 반바지' },
  { id: 'autumn', label: '긴팔 스웨터' },
  { id: 'winter', label: '블루 꽈배기 니트' },
  { id: 'cream', label: '크림 꽈배기 니트' },
  { id: 'berry', label: '베리 꽈배기 니트' },
] as const;

export type AvatarOutfit = (typeof AVATAR_OUTFITS)[number]['id'];

export type RoomAvatarLook = {
  hair: Record<AvatarGender, AvatarHairstyle>;
  hairColor: Record<AvatarGender, AvatarHairColor>;
  outfit: AvatarOutfit;
  headphones: boolean;
};

const readHair = (gender: AvatarGender, value: unknown): AvatarHairstyle =>
  AVATAR_HAIRSTYLES[gender].find(({ id }) => id === value)?.id ?? 'default';

export const readRoomAvatarLook = (value?: unknown): RoomAvatarLook => {
  const input = value && typeof value === 'object' ? value : {};
  const hair =
    'hair' in input && input.hair && typeof input.hair === 'object'
      ? input.hair
      : {};
  const hairColor =
    'hairColor' in input &&
    input.hairColor &&
    typeof input.hairColor === 'object'
      ? input.hairColor
      : {};
  return {
    hair: {
      woman: readHair('woman', 'woman' in hair ? hair.woman : undefined),
      man: readHair('man', 'man' in hair ? hair.man : undefined),
    },
    hairColor: {
      woman: readHairColor('woman' in hairColor ? hairColor.woman : undefined),
      man: readHairColor('man' in hairColor ? hairColor.man : undefined),
    },
    outfit:
      ('outfit' in input
        ? AVATAR_OUTFITS.find(({ id }) => id === input.outfit)?.id
        : undefined) ?? 'season',
    headphones: 'headphones' in input && input.headphones === true,
  };
};

const KNIT_COLORS: Partial<Record<AvatarOutfit, RoomTheme>> = {
  cream: { hue: -165, saturate: 0.12, brightness: 1.33, lift: 0.18 },
  berry: { hue: 118, saturate: 0.62, brightness: 1.06, lift: 0.06 },
};

export const avatarWardrobe = (
  outfit: AvatarOutfit,
  season: BackgroundSeason
) => {
  const color = KNIT_COLORS[outfit];
  const garment =
    outfit === 'season'
      ? season
      : outfit === 'cream' || outfit === 'berry'
        ? 'winter'
        : outfit;
  return { garment, tint: garment === 'spring' ? SPRING_OUTFIT_THEME : color };
};

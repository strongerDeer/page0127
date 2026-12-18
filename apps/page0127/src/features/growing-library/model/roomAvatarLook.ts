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
  { id: 'spring', label: '가디건' },
  { id: 'summer', label: '반팔과 반바지' },
  { id: 'autumn', label: '스웨트셔츠' },
  { id: 'winter', label: '꽈배기 니트' },
  { id: 'overshirt', label: '오버셔츠' },
  { id: 'hoodie', label: '후드티' },
] as const;

export type AvatarOutfit = (typeof AVATAR_OUTFITS)[number]['id'];
export type AvatarGarment = Exclude<AvatarOutfit, 'season'>;

export const AVATAR_OUTFIT_COLORS = [
  { id: 'default', label: '기본색' },
  { id: 'navy', label: '네이비', swatch: '#293953' },
  { id: 'sage', label: '세이지', swatch: '#7b917f' },
  { id: 'burgundy', label: '버건디', swatch: '#784252' },
  { id: 'charcoal', label: '차콜', swatch: '#494b52' },
  { id: 'terracotta', label: '테라코타', swatch: '#9e6552' },
] as const;

export type AvatarOutfitColor = (typeof AVATAR_OUTFIT_COLORS)[number]['id'];

export type RoomAvatarLook = {
  hair: Record<AvatarGender, AvatarHairstyle>;
  hairColor: Record<AvatarGender, AvatarHairColor>;
  outfit: AvatarOutfit;
  outfitColor: AvatarOutfitColor;
  headphones: boolean;
};

export const FIRST_RELEASE_HAIRSTYLES: Record<AvatarGender, readonly AvatarHairstyle[]> = {
  woman: ['default', 'blunt-bob'],
  man: ['default', 'part'],
};

export const FIRST_RELEASE_HAIR_COLORS: readonly AvatarHairColor[] = [
  'natural-black',
  'dark-brown',
];

// Apply the release limits when rendering. Keep the saved preferences for future use.
export const firstReleaseAvatarLook = (look: RoomAvatarLook): RoomAvatarLook => ({
  hair: {
    woman: FIRST_RELEASE_HAIRSTYLES.woman.includes(look.hair.woman) ? look.hair.woman : 'default',
    man: FIRST_RELEASE_HAIRSTYLES.man.includes(look.hair.man) ? look.hair.man : 'default',
  },
  hairColor: {
    woman: FIRST_RELEASE_HAIR_COLORS.includes(look.hairColor.woman) ? look.hairColor.woman : 'natural-black',
    man: FIRST_RELEASE_HAIR_COLORS.includes(look.hairColor.man) ? look.hairColor.man : 'natural-black',
  },
  outfit: 'season',
  outfitColor: 'default',
  headphones: false,
});

const readHair = (gender: AvatarGender, value: unknown): AvatarHairstyle =>
  AVATAR_HAIRSTYLES[gender].find(({ id }) => id === value)?.id ?? 'default';

const readOutfit = (value: unknown): AvatarOutfit => {
  if (value === 'cream' || value === 'berry') return 'winter';
  return AVATAR_OUTFITS.find(({ id }) => id === value)?.id ?? 'season';
};

const readOutfitColor = (value: unknown): AvatarOutfitColor =>
  AVATAR_OUTFIT_COLORS.find(({ id }) => id === value)?.id ?? 'default';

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
    outfit: readOutfit('outfit' in input ? input.outfit : undefined),
    outfitColor: readOutfitColor('outfitColor' in input ? input.outfitColor : undefined),
    headphones: 'headphones' in input && input.headphones === true,
  };
};

const OUTFIT_THEMES: Record<Exclude<AvatarOutfitColor, 'default'>, RoomTheme> = {
  navy: { hue: 0, saturate: 0.9, brightness: 0.65 },
  sage: { hue: -89, saturate: 0.32, brightness: 1.04, lift: 0.1 },
  burgundy: { hue: 133, saturate: 0.7, brightness: 0.86, lift: 0.035 },
  charcoal: { hue: 0, saturate: 0.08, brightness: 0.72, lift: 0.025 },
  terracotta: { hue: 164, saturate: 0.68, brightness: 1.04, lift: 0.08 },
};

export const avatarWardrobe = (
  outfit: AvatarOutfit,
  season: BackgroundSeason,
  color: AvatarOutfitColor = 'default'
) => {
  const garment = outfit === 'season' ? season : outfit;
  const tint = color === 'default'
    ? garment === 'spring' ? SPRING_OUTFIT_THEME : undefined
    : OUTFIT_THEMES[color];
  return { garment, tint };
};

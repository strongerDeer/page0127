import { describe, expect, it } from 'vitest';

import { avatarWardrobe, firstReleaseAvatarLook, readRoomAvatarLook } from './roomAvatarLook';

const wardrobe = (input: unknown) => {
  const { outfit, outfitColor } = readRoomAvatarLook(input);
  return avatarWardrobe(outfit, 'spring', outfitColor);
};

describe('서재 아바타 의상 설정', () => {
  it('첫 공개에서 저장된 아바타를 보존하며 공개한 선택지만 그린다', () => {
    const saved = readRoomAvatarLook({
      hair: { woman: 'waves', man: 'part' },
      hairColor: { woman: 'bleach-blonde', man: 'dark-brown' },
      outfit: 'hoodie',
      outfitColor: 'navy',
      headphones: true,
    });
    expect(firstReleaseAvatarLook(saved)).toEqual({
      hair: { woman: 'default', man: 'part' },
      hairColor: { woman: 'natural-black', man: 'dark-brown' },
      outfit: 'season',
      outfitColor: 'default',
      headphones: false,
    });
    expect(saved.outfit).toBe('hoodie');
    expect(saved.hair.woman).toBe('waves');
    expect(saved.headphones).toBe(true);
  });

  it.each(['cream', 'berry'])('기존 %s 니트는 기본 꽈배기 니트로 읽는다', (outfit) => {
    expect(wardrobe({ outfit })).toEqual({ garment: 'winter', tint: undefined });
  });

  it('계절 의상과 색상을 독립적으로 적용한다', () => {
    const { outfit, outfitColor } = readRoomAvatarLook({ outfit: 'season', outfitColor: 'sage' });
    const spring = avatarWardrobe(outfit, 'spring', outfitColor);
    const winter = avatarWardrobe(outfit, 'winter', outfitColor);
    expect(spring.garment).toBe('spring');
    expect(winter.garment).toBe('winter');
    expect(winter.tint).toBe(spring.tint);
    expect(winter.tint).toBeDefined();
  });

  it.each(['overshirt', 'hoodie'])('%s 선택과 기본색을 복원한다', (outfit) => {
    expect(wardrobe({ outfit, outfitColor: 'unknown' })).toEqual({ garment: outfit, tint: undefined });
  });

  it('삭제한 베스트는 계절 의상으로 읽는다', () => {
    expect(readRoomAvatarLook({ outfit: 'vest' }).outfit).toBe('season');
  });
});

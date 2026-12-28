import { renderToStaticMarkup } from 'react-dom/server';

import { existsSync } from 'node:fs';
import { expect, it } from 'vitest';

import { avatarLayersFor } from '../config/sceneAssets';
import {
  AVATAR_HAIR_COLORS,
  AVATAR_HAIRSTYLES,
  AVATAR_OUTFITS,
  avatarWardrobe,
  readRoomAvatarLook,
} from '../model/roomAvatarLook';
import { RoomAvatarLookControls } from './RoomAvatarLookControls';

it.each(['woman', 'man'] as const)(
  '%s 헤어·머리색과 옷의 모든 원본이 있다',
  (avatar) => {
    const anchor = { x: 0, y: 0, w: 660, h: 1392 };
    const paths = new Set<string>();
    for (const hair of AVATAR_HAIRSTYLES[avatar]) {
      for (const color of AVATAR_HAIR_COLORS) {
        for (const outfit of AVATAR_OUTFITS) {
          const { garment } = avatarWardrobe(outfit.id, 'winter');
          for (const { part } of avatarLayersFor(
            anchor,
            avatar,
            garment,
            hair.id,
            color.id,
            true
          )) {
            paths.add(part.src);
          }
        }
      }
    }
    expect(paths.size).toBe(7 * 4 + 6 + 1);
    for (const path of paths)
      expect(existsSync('public' + path), path).toBe(true);
  }
);

it('첫 공개 때 숨겨졌던 조합을 미리보기와 선택 상태에 복원한다', () => {
  const html = renderToStaticMarkup(
    <RoomAvatarLookControls
      avatar='woman'
      season='winter'
      look={readRoomAvatarLook({
        hair: { woman: 'waves' },
        hairColor: { woman: 'bleach-blonde' },
        outfit: 'hoodie',
        outfitColor: 'sage',
        headphones: true,
      })}
      onChange={() => {}}
    />
  );
  expect(html).toContain('woman-waves-bleach-blonde.webp');
  expect(html).toContain('woman-outfit-hoodie-v18.webp');
  expect(html).toContain('headphones-ivory-v1.webp');
  expect(html).toContain('aria-pressed="true">긴 웨이브');
  expect(html).not.toMatch(/옷차림|의상|헤드폰/);
  expect(html).toContain('outfit-tint');
});

it.each(['woman', 'man'] as const)('%s 기본 선택은 헤어 7종과 머리색 4종뿐이다', (avatar) => {
  const html = renderToStaticMarkup(
    <RoomAvatarLookControls
      avatar={avatar}
      season='winter'
      look={readRoomAvatarLook()}
      onChange={() => {}}
    />
  );
  for (const { label } of [...AVATAR_HAIRSTYLES[avatar], ...AVATAR_HAIR_COLORS])
    expect(html).toContain(label);
  expect(html.match(/<button /g)).toHaveLength(11);
  expect(html).not.toMatch(/옷차림|의상|헤드폰|headphones|구매/);
  expect(html).toContain(avatar + '-outfit-winter-');
});

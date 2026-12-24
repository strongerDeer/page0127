import { OFFICIAL_USERNAME } from '@/entities/profile/model/officialLibrary';

import {
  MY_ROOM_PATH,
  publicRoomPath,
} from '@/features/growing-library/model/roomPath';
import { roomPreviewImage } from '@/features/growing-library/model/roomPreviewCard';

import type { HeroSlide } from '@/entities/banner/types';

export const growingLibraryBelt = ({
  use,
  view,
}: {
  use: boolean;
  view: boolean;
}): HeroSlide | null => {
  if (!view) return null;

  const cta = use ? '내 자라는 서재로' : '공식 서재 구경하기';
  return {
    id: 'growing-library-home',
    countInAdmin: false,
    eyebrow: '자라는 서재',
    lines: ['읽은 책이 한 권씩', '내 서재에 꽂혀요'],
    sub: cta,
    href: use ? MY_ROOM_PATH : publicRoomPath(OFFICIAL_USERNAME),
    cta,
    bg: '#132a48',
    fg: '#ffffff',
    beltStyle: 'custom',
    beltArt: roomPreviewImage('blue').wide,
  };
};

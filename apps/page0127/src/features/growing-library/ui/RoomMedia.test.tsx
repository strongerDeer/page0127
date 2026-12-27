import { renderToStaticMarkup } from 'react-dom/server';

import { expect, it } from 'vitest';

import {
  EdgeBookArt,
  mobileRoomImage,
  outsideInitialShelf,
  RoomImage,
  RoomMedia,
} from './RoomMedia';

import type { ShelfSlot } from '../model/shelfLayout';

const root = '/images/library-preview/';
const rug = root + 'props/rug.webp';
const slot: ShelfSlot = {
  book: {
    id: 'test',
    title: 'Test',
    kind: 'spine',
    w: 20,
    h: 220,
    color: '#555',
    art: '/spine.webp',
  },
  x: 10,
  y: 140,
  w: 5,
  h: 43,
};

it.each([
  ['backgrounds/repaint/sea-winter-day-v6.webp', 640],
  ['backgrounds/repaint/sea-summer-day-v6.webp', 640],
  ['avatar-layers/woman-outfit-winter-v18.webp', 640],
  ['avatar-layers/man-outfit-hoodie-v18.webp', 640],
  ['props/kumquat-autumn-v1.webp', 384],
  ['props/rug.webp', 828],
] as const)('모바일 첫 화면 리소스 %s', (file, width) => {
  expect(mobileRoomImage(root + file)).toBe(
    `/_next/image?url=${encodeURIComponent(root + file)}&w=${width}&q=75`
  );
});

it.each([
  '/spine.webp',
  'https://example.org/cover.webp',
  root + 'props/mug.webp',
])('책과 다른 그림의 주소를 변경하지 않는다 %s', (src) => {
  expect(mobileRoomImage(src)).toBe(src);
});

const render = (mode: 'mobile' | 'zoom' | 'original') =>
  renderToStaticMarkup(
    <RoomMedia.Provider value={mode}>
      <svg>
        <RoomImage href={rug} />
        <EdgeBookArt slot={slot}>
          <image href='/spine.webp' />
        </EdgeBookArt>
      </svg>
    </RoomMedia.Provider>
  );

it('모바일에서 화면 밖 책의 자리와 터치 영역을 남기고 그림 요청만 늦춘다', () => {
  const svg = render('mobile');
  expect(svg).toContain('/_next/image?');
  expect(svg).toContain('data-room-pending');
  expect(svg).toContain('x="10" y="140" width="5" height="43"');
  expect(svg).not.toContain('/spine.webp');
});

it('양옆 확장 책장의 상대 좌표와 경계에 걸친 책의 폭을 반영한다', () => {
  expect(outsideInitialShelf(160, 8, -130)).toBe(true);
  expect(outsideInitialShelf(360, 8, 128)).toBe(true);
  expect(outsideInitialShelf(180, 12, -130)).toBe(false);
  expect(outsideInitialShelf(350, 8, 128)).toBe(false);
});

it('줌은 원본 그림으로 바꾸고, PC·재생·저장은 보이지 않는 책까지 원본으로 그린다', () => {
  expect(render('zoom')).toContain(`href="${rug}"`);
  const output = render('original');
  expect(output).toContain(`href="${rug}"`);
  expect(output).toContain('href="/spine.webp"');
  expect(output).not.toMatch(/data-room-(original|pending)|_next\/image/);
});

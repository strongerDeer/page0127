import { renderToStaticMarkup } from 'react-dom/server';

import { expect, it } from 'vitest';

import { StoryPreviewImage } from '@/entities/story/ui/StoryPreviewImage';

import { CharacterMap } from './CharacterMap';

it('전체 관계도와 모바일 카드를 함께 미리 받지 않고 큰 파일은 표시 폭에 맞춘다', () => {
  const full = {
    src: '/images/stories/full.webp',
    width: 1600,
    height: 2400,
    alt: '전체',
  };
  const html = renderToStaticMarkup(
    <CharacterMap
      full={full}
      cards={[{ ...full, src: '/images/stories/first.webp', alt: '카드' }]}
      title='책'
    />
  );
  expect(html).not.toContain('rel="preload"');
  expect(html.match(/loading="lazy"/g)).toHaveLength(2);
  expect(html.match(/srcSet=/gi)).toHaveLength(2);
  expect(html).toContain('720px');
  expect(html).toContain('86vw');
});

it.each([
  ['https://image.yes24.com/goods/123/L', 1600],
  ['/images/stories/small.webp', 640],
  [
    'http://127.0.0.1:54321/storage/v1/object/public/story-images/test.webp',
    1800,
  ],
] as const)(
  '작은 파일과 외부·로컬 원격 주소는 그대로 보낸다 %s',
  (src, width) => {
    const html = renderToStaticMarkup(
      <StoryPreviewImage
        src={src}
        alt=''
        width={width}
        height={1200}
        sizes='320px'
      />
    );
    expect(html).toContain('src="' + src + '"');
    expect(html).not.toContain('/_next/image');
  }
);

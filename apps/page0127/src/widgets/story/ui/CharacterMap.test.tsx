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
  expect(html).toContain('인물관계도 보기 방식');
  expect(html).toContain('전체 관계도');
  expect(html).toContain('카드로 보기');
  expect(html).not.toContain('rel="preload"');
  expect(html.match(/loading="lazy"/g)).toHaveLength(2);
  expect(html.match(/srcSet=/gi)).toHaveLength(2);
  expect(html).toContain('720px');
  expect(html).toContain('86vw');
});

it('전체 그림만 있으면 보기 전환을 표시하지 않는다', () => {
  const full = {
    src: '/images/stories/full.webp',
    width: 640,
    height: 800,
    alt: '전체',
  };
  const html = renderToStaticMarkup(
    <CharacterMap full={full} cards={[]} title='책' />
  );
  expect(html).not.toContain('인물관계도 보기 방식');
  expect(html).toContain('alt="전체"');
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

it('초기 렌더부터 스크린리더 문구를 슬라이드 영역 안에 두고 먼 카드의 자리를 유지한다', () => {
  const cards = Array.from({ length: 4 }, (_, i) => ({
    src: '/images/stories/card' + i + '.webp',
    width: 1800,
    height: 2250,
    alt: '설명 ' + i,
  }));
  const html = renderToStaticMarkup(
    <CharacterMap full={null} cards={cards} title='책' />
  );
  expect(html).not.toContain('인물관계도 보기 방식');
  expect(html).toContain('class="relative overflow-hidden"');
  expect(html.match(/data-distant="true"/g)).toHaveLength(2);
  expect(html.match(/aspect-ratio:1800 \/ 2250/g)).toHaveLength(4);
  expect(html.match(/이 카드로 넘기기/g)).toHaveLength(3);
  for (const card of cards) expect(html).toContain('alt="' + card.alt + '"');
});

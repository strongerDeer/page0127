import { renderToStaticMarkup } from 'react-dom/server';

import { expect, it } from 'vitest';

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

import { expect, it } from 'vitest';

import { readingPicks } from './readingPicks';

const image = { src: '/story.png', width: 1200, height: 630, alt: '' };
const story = {
  slug: 'a',
  updatedAt: '2026-01-01T00:00:00Z',
  title: '전시 후기 | 더보기',
  bookTitle: '',
  coverImage: image,
  coverPosition: '40% 60%',
  mapImage: null,
  mapCards: [],
};
it('대표 이미지와 카드가 있는 공개 글을 해당 글 및 관계도에 연결한다', () => {
  const {
    articles: [article],
    map,
  } = readingPicks([
    story,
    { ...story, slug: 'b', bookTitle: '책', mapCards: [image] },
  ]);
  expect(article).toMatchObject({
    href: '/blog/a',
    title: '전시 후기',
    position: '40% 60%',
    image,
  });
  expect(map).toMatchObject({
    href: '/blog/b#character-map',
    title: '책',
    image: { src: '/blog/b/share-image?v=1767225600000' },
  });
});
it('한 글에 두 그림이 모두 있어도 관계도로 이동할 수 있다', () => {
  expect(readingPicks([{ ...story, mapImage: image }]).map?.href).toBe(
    '/blog/a#character-map'
  );
});
it('표지가 없는 글도 포함해 최신 공개 글 세 개만 순서대로 표시한다', () => {
  const { articles } = readingPicks(
    ['a', 'b', 'c', 'd'].map((slug) => ({ ...story, slug, coverImage: null }))
  );
  expect(articles.map((article) => article.href)).toEqual([
    '/blog/a',
    '/blog/b',
    '/blog/c',
  ]);
});
it('공개 글이 없으면 빈 목록을 돌려준다', () => {
  expect(readingPicks([])).toEqual({ articles: [], map: undefined });
});

it('새 글의 관계도 여부와 수정 시각에 따라 최신 관계도와 OG 주소를 갱신한다', () => {
  const old = { ...story, mapImage: image };
  const next = { ...story, slug: 'new' };
  expect(readingPicks([next, old]).map?.href).toBe('/blog/a#character-map');
  const added = { ...next, mapCards: [image] };
  const latest = readingPicks([added, old]).map;
  expect(latest?.href).toBe('/blog/new#character-map');
  expect(
    readingPicks([{ ...added, updatedAt: '2026-01-02T00:00:00Z' }, old]).map
      ?.image.src
  ).not.toBe(latest?.image.src);
});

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
const latest = ['a', 'b', 'c', 'd'].map((slug) => ({ ...story, slug }));
it('표지 유무에 관계없이 발행순 네 개까지만 노출한다', () => {
  const { articles } = readingPicks(
    [...latest, { ...story, slug: 'e' }].map((row, i) =>
      i === 2 ? { ...row, coverImage: null } : row
    )
  );
  expect(articles.map((item) => item.href)).toEqual([
    '/blog/a',
    '/blog/b',
    '/blog/c',
    '/blog/d',
  ]);
  expect(articles[0]).toMatchObject({
    title: '전시 후기',
    image,
    position: '40% 60%',
  });
});
it('최근 글의 작품은 반복하지 않고 다음 관계도 글의 OG와 본문을 연결한다', () => {
  const duplicate = { ...story, bookTitle: '브람스', mapImage: image };
  const other = {
    ...story,
    slug: 'other',
    bookTitle: '다른 작품',
    mapCards: [image],
  };
  const rows = [
    duplicate,
    ...latest.slice(1),
    { ...duplicate, slug: 'dup' },
    other,
  ];
  expect(readingPicks(rows).map).toMatchObject({
    href: '/blog/other#character-map',
    title: '다른 작품',
    image: { src: '/blog/other/share-image?v=1767225600000' },
  });
  expect(
    readingPicks([
      ...rows.slice(0, -1),
      { ...other, updatedAt: '2026-01-02T00:00:00Z' },
    ]).map?.image.src
  ).not.toBe(readingPicks(rows).map?.image.src);
});
it('새 글이 발행돼 네 번째 글이 밀리면 그 글의 관계도를 보여준다', () => {
  const rows = [
    ...latest.slice(0, 3),
    { ...story, slug: 'map', mapImage: image },
  ];
  expect(readingPicks(rows).map).toBeUndefined();
  expect(readingPicks([{ ...story, slug: 'new' }, ...rows]).map?.href).toBe(
    '/blog/map#character-map'
  );
});
it('공개 글이 없으면 빈 목록을 돌려준다', () => {
  expect(readingPicks([])).toEqual({ articles: [], map: undefined });
});

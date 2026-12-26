import { expect, it } from 'vitest';

import { readingPicks } from './readingPicks';

const image = { src: '/story.png', width: 1200, height: 630, alt: '' };
const story = {
  slug: 'a',
  title: '전시 후기 | 더보기',
  coverImage: image,
  coverPosition: '40% 60%',
};
const latest = ['a', 'b', 'c', 'd'].map((slug) => ({ ...story, slug }));
it('표지 유무에 관계없이 발행순 네 개까지만 노출한다', () => {
  const articles = readingPicks(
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
it('공개 글이 없으면 빈 목록을 돌려준다', () => {
  expect(readingPicks([])).toEqual([]);
});

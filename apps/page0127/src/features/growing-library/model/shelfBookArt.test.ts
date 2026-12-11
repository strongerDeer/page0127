import { describe, expect, it } from 'vitest';

import { shelfBookArt } from './shelfBookArt';

import type { ShelfBook } from './shelfLayout';

const book: ShelfBook = {
  id: 'book',
  title: '여행의 이유',
  kind: 'spine',
  w: 18,
  h: 210,
  art: null,
  color: '#eddbc5',
};

describe('서재의 실제 책 그림', () => {
  const detail = {
    author: '김영하',
    cover: '/cover.webp',
    coverFallback: '/backup-cover.webp',
    rating: null,
    lifeBook: false,
    review: null,
    completedOn: null,
  };

  it('실제 책등, 대체 책등, 같은 책 표지의 순서로 시도한다', () => {
    expect(
      shelfBookArt({
        ...book,
        detail,
        art: '/spine.webp',
        fallbackArt: '/backup-spine.webp',
      })
    ).toEqual([
      { src: '/spine.webp', kind: 'spine' },
      { src: '/backup-spine.webp', kind: 'spine' },
      { src: '/cover.webp', kind: 'cover' },
      { src: '/backup-cover.webp', kind: 'cover' },
    ]);
  });

  it('책등을 모르면 표지부터 시도하고 동일한 이미지 주소는 한 번만 쓴다', () => {
    expect(shelfBookArt({ ...book, detail })[0]).toEqual({
      src: '/cover.webp',
      kind: 'cover',
    });
    expect(
      shelfBookArt({
        ...book,
        kind: 'cover',
        detail,
        art: detail.cover,
        fallbackArt: detail.coverFallback,
      })
    ).toHaveLength(2);
  });

  it('이미지가 없는 기록에 임의의 그림을 추가하지 않는다', () => {
    expect(shelfBookArt(book)).toEqual([]);
  });
});

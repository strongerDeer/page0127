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

  it('책등 칸에는 실제 책등과 대체 책등만 사용한다', () => {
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
    ]);
  });

  it('책등이 없으면 표지가 있어도 글자로 표시한다', () => {
    expect(shelfBookArt({ ...book, detail })).toEqual([]);
  });

  it('정면 표지는 기존 대체 순서를 유지하고 동일 주소는 한 번만 쓴다', () => {
    expect(shelfBookArt({ ...book, kind: 'cover', detail })).toEqual([
      { src: detail.cover, kind: 'cover' },
      { src: detail.coverFallback, kind: 'cover' },
    ]);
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

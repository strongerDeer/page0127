import { describe, expect, it } from 'vitest';

import { toStory } from './toStory';

const row = {
  id: 'id-1',
  slug: 'a',
  book_id: 'book-1',
  map_image: null,
  book_title: '책',
  book_author: null,
  title: '제목',
  description: null,
  rating: null,
  published_at: '2026-11-23T00:00:00Z',
  updated_at: '2026-11-23T01:00:00Z',
};

describe('toStory', () => {
  // 서점 책 제목에는 부제·판 표기가 붙어 온다. 블로그에서는 책 이름만 보여 준다
  it('책 제목의 판 표기를 떼고 보여 준다', () => {
    expect(toStory({ ...row, book_title: '모순 - 개정판' }).bookTitle).toBe(
      '모순'
    );
    expect(toStory({ ...row, book_title: '어린 왕자 (개정판)' }).bookTitle).toBe(
      '어린 왕자'
    );
  });

  it('본문 첫 제목의 기본값과 숨김을 구별한다', () => {
    expect(toStory(row).firstHeading).toBeNull();
    for (const first_heading of [null, '', '줄거리'])
      expect(toStory({ ...row, first_heading }).firstHeading).toBe(
        first_heading
      );
  });

  it('JSONB 칸 모양이 틀린 항목은 버리고 페이지를 살린다', () => {
    const story = toStory({
      ...row,
      map_image: { src: '/images/stories/a.webp', width: 'x', height: 1 },
      map_cards: [
        { src: '/images/stories/b.webp', width: 10, height: 20, alt: '카드' },
        'garbage',
      ],
      characters: [
        { name: '묶음', people: [{ name: '영두' }, { role: '이름 없음' }] },
        { name: '빈 묶음', people: [] },
        null,
      ],
      body: null,
    });
    expect(story.mapImage).toBeNull();
    expect(story.mapCards).toHaveLength(1);
    expect(story.characters).toEqual([
      { name: '묶음', people: [{ name: '영두', role: '' }] },
    ]);
    expect(story.characterNames).toEqual(['영두']);
    expect(story.body).toBe('');
    expect(story.author).toBe('');
    expect(story.rating).toBe(0);
  });

  it('승인된 서점 책의 ISBN만 서재와 잇고, 이름은 중복을 없앤다', () => {
    const catalog = {
      isbn: '9780000000001',
      review_status: 'approved',
      source: 'yes24',
    };
    const story = toStory({
      ...row,
      global_books: catalog,
      characters: [
        {
          name: '가족',
          people: [{ name: '진진', role: '화자' }, { name: '진진' }],
        },
      ],
    });
    expect(story.characterNames).toEqual(['진진']);
    expect(story.bookIsbn).toBe(catalog.isbn);
    expect(
      toStory({ ...row, global_books: { ...catalog, source: 'manual' } })
        .bookIsbn
    ).toBeNull();
    expect(
      toStory({
        ...row,
        global_books: { ...catalog, review_status: 'pending' },
      }).bookIsbn
    ).toBeNull();
  });

  it('책 없는 글은 bookId null·제목 빈칸, 첫 숫자(lead_stat)를 읽는다', () => {
    const story = toStory({
      ...row,
      book_id: null,
      book_title: '',
      map_image: null,
      lead_stat: { value: 38.5, unit: '%', label: '성인', people: 3.85 },
    });
    expect(story.bookId).toBeNull();
    expect(story.bookTitle).toBe('');
    expect(story.leadStat).toEqual({
      value: 38.5,
      unit: '%',
      label: '성인',
      people: 3.85,
    });
  });

  it('lead_stat 모양이 틀리면 null', () => {
    expect(
      toStory({ ...row, map_image: null, lead_stat: { value: 'x' } }).leadStat
    ).toBeNull();
  });

  it('대표 이미지·위치·글 종류 — 없으면 기본값(마이그레이션 전 행도 그대로)', () => {
    const story = toStory({ ...row, map_image: null });
    expect(story.coverImage).toBeNull();
    expect(story.coverPosition).toBe('50% 50%');
    expect(story.kind).toBe('review');
  });

  it('글 종류 — kind 를 믿고, 없거나 모르는 값이면 옛 칸으로 짐작', () => {
    expect(toStory({ ...row, map_image: null, kind: 'making' }).kind).toBe(
      'making'
    );
    expect(toStory({ ...row, map_image: null, kind: 'info' }).kind).toBe(
      'info'
    );
    expect(
      toStory({ ...row, map_image: null, kind: 'x', is_review: false }).kind
    ).toBe('info');
    expect(toStory({ ...row, map_image: null, is_review: true }).kind).toBe(
      'review'
    );
    // 책 후기인데 책이 없으면 독서 정보 — 책 카드·"독후감" 제목이 책을 전제로 한다
    expect(
      toStory({ ...row, map_image: null, book_id: null, kind: 'review' }).kind
    ).toBe('info');
  });

  it('대표 이미지·위치를 읽고, 틀린 위치는 가운데로', () => {
    const cover = {
      src: '/images/stories/c.webp',
      width: 1200,
      height: 630,
      alt: '표지',
    };
    const story = toStory({
      ...row,
      map_image: null,
      cover_image: cover,
      cover_position: '20% 0%',
      is_review: false,
    });
    expect(story.coverImage).toEqual(cover);
    expect(story.coverPosition).toBe('20% 0%');
    expect(story.kind).toBe('info');
    expect(
      toStory({ ...row, map_image: null, cover_position: 'left; color: red' })
        .coverPosition
    ).toBe('50% 50%');
  });

  it('공유용 그림은 cover_image.share 에서 읽는다', () => {
    const share = {
      src: '/images/stories/s.webp',
      width: 1200,
      height: 630,
      alt: '',
    };
    const story = toStory({
      ...row,
      map_image: null,
      cover_image: {
        src: '/images/stories/c.webp',
        width: 10,
        height: 10,
        alt: '',
        share,
      },
    });
    expect(story.shareImage).toEqual(share);
    expect(story.coverImage?.src).toBe('/images/stories/c.webp');
    expect(toStory({ ...row, map_image: null }).shareImage).toBeNull();
  });
});

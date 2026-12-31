import { describe, expect, it } from 'vitest';

import { searchStories } from './searchStories';

import type { StorySummary } from '@/entities/story';

const image = { src: '/map.webp', alt: '', width: 800, height: 600 };
const story: StorySummary = {
  id: '1',
  slug: 'christmas-carol',
  bookId: '1',
  bookIsbn: '9781234567890',
  characterNames: ['에벤에저 스크루지', '말리'],
  bookTitle: '크리스마스 캐럴',
  author: '찰스 디킨스',
  title: '우리는 무엇을 놓치고 있을까',
  description: 'Scrooge와 세 유령',
  kind: 'review',
  mapImage: null,
  mapCards: [image],
  rating: 0,
  coverImage: null,
  shareImage: null,
  coverPosition: '50% 50%',
  publishedAt: '',
  updatedAt: '',
  leadStat: null,
};
const info: StorySummary = {
  ...story,
  id: '2',
  slug: 'info',
  bookId: null,
  bookIsbn: null,
  characterNames: [],
  bookTitle: '',
  author: '',
  title: '한국인 독서량',
  description: '',
  kind: 'info',
  mapCards: [],
};
const stories = [story, info];

describe('책 이야기 검색', () => {
  it('빈 검색어는 글 순서를 유지한다', () => {
    expect(searchStories(stories, '   ')).toEqual(stories);
  });
  it('띄어쓰기와 대소문자를 무시하고 책 제목·저자·글 제목·소개를 함께 찾는다', () => {
    expect(
      searchStories(stories, ' 디킨스  크리스마스캐럴 무엇을 scrooge ')
    ).toEqual([story]);
    expect(searchStories(stories, '디킨스 독서량')).toEqual([]);
  });
  it('이름 일부, 띄어쓰기 없는 이름과 저자를 함께 검색한다', () => {
    expect(searchStories(stories, '말리')).toEqual([story]);
    expect(searchStories(stories, '에벤에저스크루지 디킨스')).toEqual([story]);
    expect(searchStories(stories, '말리 한국인')).toEqual([]);
  });
  it('책 없는 글도 종류와 제목으로 찾는다', () => {
    expect(searchStories(stories, '독서정보 한국인')).toEqual([info]);
  });
  it.each(['전시·공간', '전시공간', '전시 공간'])(
    '전시 분류명 %s으로 책 없는 글을 검색한다',
    (query) => {
      const exhibition: StorySummary = {
        ...info,
        slug: 'exhibition-test',
        title: '글자를 그리는 사람들',
        kind: 'exhibition',
      };
      expect(searchStories([...stories, exhibition], query)).toEqual([
        exhibition,
      ]);
    }
  );
  it('소개에 적지 않은 카드형·전체 그림형 관계도도 검색한다', () => {
    const full = { ...info, mapImage: image };
    expect(searchStories([...stories, full], '인물 관계도')).toEqual([
      story,
      full,
    ]);
  });
});

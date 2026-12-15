import { describe, expect, it } from 'vitest';

import { buildStoriesRss, escapeXml } from './rss';

import type { StorySummary } from './types';

const story = (over: Partial<StorySummary> = {}): StorySummary => ({
  id: '1',
  slug: 'daeonsil',
  bookId: 'b1',
  bookIsbn: null,
  characterNames: [],
  bookTitle: '대온실 수리 보고서',
  author: '김금희',
  title: '『대온실 수리 보고서』 인물관계도 & 독후감',
  description: '창경궁 대온실을 따라 걷는 이야기',
  rating: 5,
  mapImage: null,
  mapCards: [],
  coverImage: null,
  shareImage: null,
  coverPosition: '50% 50%',
  kind: 'review',
  leadStat: null,
  publishedAt: '2026-11-28T03:00:00Z',
  updatedAt: '2026-11-29T03:00:00Z',
  ...over,
});

describe('buildStoriesRss', () => {
  it('글마다 제목·주소·소개·날짜가 들어간 RSS 2.0 을 만든다', () => {
    const xml = buildStoriesRss([story()], 'https://page0127.com');
    expect(xml).toContain('<rss version="2.0"');
    expect(xml).toContain('<link>https://page0127.com/blog</link>');
    expect(xml).toContain(
      '<atom:link href="https://page0127.com/rss.xml" rel="self"'
    );
    expect(xml).toContain('<link>https://page0127.com/blog/daeonsil</link>');
    expect(xml).toContain('<pubDate>Sat, 28 Nov 2026 03:00:00 GMT</pubDate>');
    expect(xml).toContain('<category>대온실 수리 보고서</category>');
    expect(xml).toContain(
      '<lastBuildDate>Sun, 29 Nov 2026 03:00:00 GMT</lastBuildDate>'
    );
  });

  it('제목의 & 같은 특수문자를 이스케이프한다', () => {
    const xml = buildStoriesRss([story()], 'https://page0127.com');
    expect(xml).toContain('인물관계도 &amp; 독후감');
    expect(xml).not.toContain('인물관계도 & 독후감');
  });

  it('책 없는 글은 분류를 비운다', () => {
    const xml = buildStoriesRss(
      [story({ bookId: null, bookTitle: '', author: '' })],
      'https://page0127.com'
    );
    expect(xml).not.toContain('<category>');
  });

  it('글이 없어도 빈 채널은 유효하다', () => {
    const xml = buildStoriesRss([], 'https://page0127.com');
    expect(xml).toContain('<channel>');
    expect(xml).not.toContain('<item>');
    expect(xml).not.toContain('<lastBuildDate>');
  });
});

describe('escapeXml', () => {
  it('XML 특수문자 다섯 개를 바꾼다', () => {
    expect(escapeXml(`<a href="x">'&'</a>`)).toBe(
      '&lt;a href=&quot;x&quot;&gt;&apos;&amp;&apos;&lt;/a&gt;'
    );
  });
});

import { renderToStaticMarkup } from 'react-dom/server';

import { describe, expect, it } from 'vitest';

import { createTestBook } from '@/entities/book/model/createTestBook';

import { readingMapLinks } from './readingMaps';
import { ReadingNowStrip } from './ReadingNowStrip';

const href = (book: { id: string }) => `/me/${book.id}`;

describe('ReadingNowStrip', () => {
  it('읽는 책이 없으면 그리지 않는다', () => {
    expect(
      renderToStaticMarkup(<ReadingNowStrip books={[]} bookHref={href} />)
    ).toBe('');
  });

  const render = () =>
    renderToStaticMarkup(
      <ReadingNowStrip
        books={[
          createTestBook({
            title: '대온실 수리 보고서',
            cover_image: 'https://example.com/cover.jpg',
            status: 'reading',
            start_date: '2026-10-02',
          }),
          createTestBook({ title: '손절사회', status: 'reading' }),
        ]}
        bookHref={href}
      />
    );

  it('초기 HTML에 표지 요청 없이 링크와 이미지 자리를 남긴다', () => {
    const html = render();
    expect(html).not.toContain('<img');
    expect(html).toContain('href="/me/');
    expect(html).toContain('h-21 w-14');
  });

  it('표지를 크게(56×84), 제목은 말풍선으로만 — 시작일은 말풍선 안(M/D~)', () => {
    const html = render();
    expect(html).toContain('지금 읽는 중');
    expect(html).toContain('h-21 w-14');
    expect((html.match(/role="tooltip"/g) ?? []).length).toBe(2);
    expect(html).toMatch(/role="tooltip"[^>]*>대온실 수리 보고서 · 10\/2~</);
    // 시작일이 없는 책은 날짜를 만들지 않는다
    expect((html.match(/~</g) ?? []).length).toBe(1);
  });

  it('말풍선은 스트립 밖으로 나가지 않는다 — 가로만 잘라(clip) 페이지 가로 스크롤을 막고, 위치는 --tip-shift 로 안쪽에 밀어 넣는다', () => {
    const html = render();
    expect(html).toMatch(/<section[^>]*overflow-x-clip/);
    expect(html).toMatch(/role="tooltip"[^>]*var\(--tip-shift\)/);
  });

  it('제목이 화면에 상시 보이지 않아도 링크 이름으로는 읽힌다', () => {
    const html = render();
    expect(html).toContain('aria-label="대온실 수리 보고서, 10/2부터 읽는 중"');
    expect(html).toContain('aria-label="손절사회, 읽는 중"');
  });
});

describe('ReadingNowStrip · 2주 넘게 읽는 중 넛지', () => {
  const books = [
    createTestBook({ status: 'reading', start_date: '2026-10-08' }), // 15일째
    createTestBook({ status: 'reading', start_date: '2026-10-09' }), // 14일째
  ];

  it('주인 화면에서 15일째부터 N일째를 붙인다', () => {
    const html = renderToStaticMarkup(
      <ReadingNowStrip books={books} bookHref={href} nudgeToday='2026-10-22' />
    );
    expect((html.match(/data-reading-nudge/g) ?? []).length).toBe(1);
    expect(html).toContain('15일째');
    expect(html).toContain('읽는 중, 15일째"');
  });

  it('방문자 화면(nudgeToday 없음)에는 붙이지 않는다', () => {
    const html = renderToStaticMarkup(
      <ReadingNowStrip books={books} bookHref={href} />
    );
    expect(html).not.toContain('data-reading-nudge');
  });
});

describe('읽는 책의 인물관계도', () => {
  const books = [
    createTestBook({
      id: 'reading',
      title: '모순',
      status: 'reading',
      isbn: 'book-1',
    }),
    createTestBook({ id: 'completed', status: 'completed', isbn: 'book-1' }),
    createTestBook({
      id: 'other',
      title: '모순',
      status: 'reading',
      isbn: 'book-2',
    }),
  ];
  const map = {
    slug: 'mosun',
    bookIsbn: 'book-1',
    mapCards: [{ src: '/1', width: 1, height: 1, alt: '' }],
    mapImage: null,
  };
  it('ISBN이 일치하는 읽는 책에 최신 관계도만 연결하고 기존 기록 링크도 유지한다', () => {
    const links = readingMapLinks(books, [
      { ...map, mapCards: [] },
      map,
      { ...map, slug: 'old' },
    ]);
    expect(links).toEqual({ reading: '/blog/mosun#character-map' });
    const html = renderToStaticMarkup(
      <ReadingNowStrip books={books} bookHref={href} readingMaps={links} />
    );
    expect(html).toContain('href="/me/reading"');
    expect(html.match(/href="\/blog\/mosun#character-map"/g)).toHaveLength(1);
    expect(
      renderToStaticMarkup(<ReadingNowStrip books={books} bookHref={href} />)
    ).not.toContain('인물관계도');
  });
});

import { renderToStaticMarkup } from 'react-dom/server';

import { describe, expect, it } from 'vitest';

import { createTestBook } from '@/entities/book/model/createTestBook';

import { DeferredShelfImage } from './DeferredShelfImage';
import { PublicBookShelf } from './PublicBookShelf';

/**
 * 내 서재 책장의 화면 밖 표지·책등은 서버 HTML 에 이미지 태그가 아예 없어야 한다.
 *
 * 태그가 있으면 크롬이 loading="lazy" 라도 화면에서 1250~2500px 앞까지 미리 받는다.
 * 첫 화면에 보이는 표지가 0장인데 15장(258KB)·책등 34장(97KB)을 첫 로드에 받던 것이
 * 2026-12-14 맥 실측이다(전체 도서에서 쓰던 방식과 같은 약속 → DeferredCover.test.tsx).
 */
const coverBook = createTestBook({
  id: 'cover-1',
  title: '소년이 온다',
  rating: 5,
  cover_image: 'https://example.com/cover.jpg',
  spine_image: 'https://example.com/spine-of-cover.jpg',
});

const spineBook = createTestBook({
  id: 'spine-1',
  title: '채식주의자',
  rating: 3,
  cover_image: 'https://example.com/cover-2.jpg',
  spine_image: 'https://example.com/spine.jpg',
});

const textSpineBook = createTestBook({
  id: 'text-1',
  title: '이미지 없는 책등',
  rating: 3,
  cover_image: null,
  spine_image: null,
});

describe('DeferredShelfImage', () => {
  it('서버 HTML 에는 자리만 있고 children(이미지)이 없다', () => {
    const html = renderToStaticMarkup(
      <DeferredShelfImage kind='cover'>
        <span data-child-image />
      </DeferredShelfImage>
    );

    expect(html).toContain('data-shelf-placeholder');
    expect(html).toContain('aria-hidden="true"');
    expect(html).not.toContain('data-child-image');
  });

  it('표지·책등은 서로 다른 자리 모양을 쓴다 — 폭 어림이 다르다', () => {
    const cover = renderToStaticMarkup(
      <DeferredShelfImage kind='cover'>x</DeferredShelfImage>
    );
    const spine = renderToStaticMarkup(
      <DeferredShelfImage kind='spine'>x</DeferredShelfImage>
    );

    expect(cover).toContain('data-shelf-placeholder="cover"');
    expect(spine).toContain('data-shelf-placeholder="spine"');
  });
});

describe('PublicBookShelf — 화면 밖 이미지 늦게 받기', () => {
  const books = [coverBook, spineBook, textSpineBook];

  it('옵션을 켜면 표지·책등 이미지 태그가 서버 HTML 에 없다', () => {
    const html = renderToStaticMarkup(
      <PublicBookShelf books={books} deferOffscreenImages />
    );

    expect(html).not.toContain('example.com/cover.jpg');
    expect(html).not.toContain('example.com/spine.jpg');
    expect(html).not.toContain('<img');
    expect(html).not.toContain('data-spine-edges');
    expect(html).toContain('data-shelf-placeholder="cover"');
    expect(html).toContain('data-shelf-placeholder="spine"');
  });

  it('책등 사진을 한 번만 그리고 비공개 책에는 북커버를 유지한다', () => {
    const privateBook = { ...spineBook, id: 'private', is_public: false };
    const html = renderToStaticMarkup(
      <PublicBookShelf books={[...books, privateBook]} />
    );
    expect(html.match(/<img [^>]*alt="채식주의자"/g)).toHaveLength(1);
    expect(html).toContain('data-quilt');
    expect(html).not.toContain('data-spine-edges');
    expect(html).not.toContain('border-image-source');
  });

  it('이미지가 없는 글자 책등은 늦출 것이 없어 그대로 그린다', () => {
    const html = renderToStaticMarkup(
      <PublicBookShelf books={[textSpineBook]} deferOffscreenImages />
    );

    expect(html).toContain('data-fallback-spine');
    expect(html).not.toContain('data-shelf-placeholder');
  });

  it('링크·말풍선(제목)은 이미지와 상관없이 그대로 있다', () => {
    const html = renderToStaticMarkup(
      <PublicBookShelf books={books} deferOffscreenImages />
    );

    expect(html).toMatch(/<a [^>]*aria-label="소년이 온다"/);
    expect(html).toMatch(/<a [^>]*aria-label="채식주의자"/);
    expect(html).toContain('role="tooltip"');
  });

  it('옵션을 끄면 지금처럼 이미지 태그를 바로 그린다', () => {
    const html = renderToStaticMarkup(<PublicBookShelf books={books} />);

    expect(html).toContain('<img');
    expect(html).not.toContain('data-shelf-placeholder');
  });
});

import { renderToStaticMarkup } from 'react-dom/server';

import { describe, expect, it } from 'vitest';

import { RenderWhenNear } from '@/shared/ui/RenderWhenNear';

import { createTestBook } from '@/entities/book/model/createTestBook';

import { BookListItem } from './BookListItem';

/**
 * 첫 화면 밖 표지는 서버 HTML 에 이미지 태그가 아예 없어야 한다.
 * 태그가 있으면 크롬이 lazy 라도 1250~2500px 앞까지 미리 받아 첫 표지(LCP)와
 * 대역폭을 다툰다(2026-11-23 전체 도서). 그 약속을 잠근다.
 */
const book = createTestBook({
  id: 'b1',
  title: '소년이 온다',
  cover_image: 'https://example.com/cover.jpg',
});

type CoverProps = Parameters<typeof BookListItem.Cover>[0];

const render = (props: Partial<CoverProps>) =>
  renderToStaticMarkup(
    <BookListItem.Cover
      href='/books/info/b1'
      title={book.title}
      author={book.author}
      cover={book.cover_image}
      spine={null}
      description={null}
      publisher={null}
      category={null}
      isRead={false}
      {...props}
    />
  );

describe('전체 도서 표지 늦게 받기', () => {
  it('일반 원격 표지는 5번째부터 화면 밖에 자리만 잡는다', () => {
    const html = render({ catalogIndex: 4 });
    expect(html).toContain('data-cover-placeholder');
    expect(html).not.toContain('alt="소년이 온다"');
  });

  it('첫 화면 표지(priority)는 늦추지 않는다', () => {
    const html = render({ catalogIndex: 0 });
    expect(html).not.toContain('data-cover-placeholder');
    expect(html).toContain('alt="소년이 온다"');
  });

  const catalog = (catalogIndex: number) =>
    render({
      cover: 'https://image.yes24.com/goods/123456/L',
      catalogIndex,
    });

  it('모바일 첫 줄은 중간 사본과 고밀도 사본 중 하나만 높은 우선순위로 받는다', () => {
    const html = catalog(1);
    expect(html).toContain('resolution &lt; 2dppx');
    expect(html).toContain('/goods/123456/M"');
    expect(html).toContain('/goods/123456/L 256w');
    expect(html.toLowerCase()).toContain('fetchpriority="high"');
    expect(html).not.toContain('rel="preload"');
    expect(html).not.toContain('data:image/');
    expect(html).not.toContain('/_next/image');
    expect(catalog(3).toLowerCase()).not.toContain('fetchpriority="high"');
  });

  it('6열의 두 줄을 HTML로 그리고 좁은 화면에서는 같은 자리에 빈 종이를 둔다', () => {
    expect(catalog(4)).toContain('width &lt; 1280px');
    expect(catalog(5)).not.toContain('height &lt; 720px');
    for (const index of [6, 11]) {
      const html = catalog(index);
      expect(html).toContain('height &lt; 720px');
      expect(html).toContain('data:image/svg+xml');
      expect(html.toLowerCase()).toContain('fetchpriority="high"');
      expect(html).toContain('/goods/123456/M 128w');
      expect(html).not.toContain('rel="preload"');
    }
    expect(catalog(12)).toContain('data-cover-placeholder');
    expect(catalog(12)).not.toContain('image.yes24.com');
  });

  it('일반 밀도 표지에는 M, 고밀도에는 L 사본을 제공한다', () => {
    const html = render({ cover: 'https://image.yes24.com/goods/123456/L' });
    expect(html).toContain('sizes="(max-width: 1100px) 104px, 128px"');
    expect(html).toContain('/goods/123456/M 128w');
    expect(html).toContain('/goods/123456/L 256w');
  });

  it('옵션을 켜지 않은 목록은 그대로 이미지 태그를 그린다', () => {
    const html = render({});
    expect(html).not.toContain('data-cover-placeholder');
    expect(html).toContain('alt="소년이 온다"');
  });

  it('표지가 없는 책은 늦출 것이 없다 — 조판 표지를 바로 그린다', () => {
    const html = render({
      title: '빈 표지',
      cover: null,
      catalogIndex: 4,
    });
    expect(html).not.toContain('data-cover-placeholder');
    expect(html).toContain('빈 표지');
  });
});

describe('RenderWhenNear', () => {
  it('서버 HTML 에는 자리 표시만 나간다(차트 청크를 첫 로드에 받지 않는다)', () => {
    const html = renderToStaticMarkup(
      <RenderWhenNear className='h-[300px]' placeholder={<i>자리</i>}>
        <b>차트</b>
      </RenderWhenNear>
    );
    expect(html).toContain('자리');
    expect(html).not.toContain('차트');
  });
});

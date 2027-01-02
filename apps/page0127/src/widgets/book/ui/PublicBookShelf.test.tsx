import { renderToReadableStream, renderToStaticMarkup } from 'react-dom/server';

import { describe, expect, it } from 'vitest';

import { createTestBook } from '@/entities/book/model/createTestBook';
import { shelfSpineWidthPx } from '@/entities/book/model/spineWidth';

import { findBookends, PublicBookShelf } from './PublicBookShelf';

import type { Book } from '@/entities/book';

/**
 * 책 칸의 크기는 로딩 전부터 고정한다. 책등 사진의 배치는 선반 CSS가 맡는다.
 */

const makeBook = (overrides: Partial<Book>): Book =>
  ({
    id: 'b1',
    is_public: true,
    title: '소년이 온다',
    cover_image: 'https://example.com/cover.jpg',
    spine_image: 'https://example.com/spine.jpg',
    thickness_mm: 20,
    read_count: 1,
    rating: null,
    is_life_book: false,
    ...overrides,
  }) as Book;

const findImg = (html: string) => html.match(/<img[^>]*>/)?.[0] ?? '';

describe('PublicBookShelf 책등', () => {
  it('재독과 표지 보기 모두 같은 판형 높이를 사용하고 회독 표시를 유지한다', () => {
    const books = [
      makeBook({ id: 'first', shelf_height_mm: 188 }),
      makeBook({ id: 'repeat', shelf_height_mm: 188, read_count: 2 }),
      makeBook({ id: 'cover', shelf_height_mm: 188, rating: 5 }),
      makeBook({ id: 'small', shelf_height_mm: 176 }),
    ];
    const html = renderToStaticMarkup(
      <PublicBookShelf books={books} compact deferOffscreenImages />
    );
    expect(html.match(/--volume-height:181px/g)).toHaveLength(3);
    expect(html).toContain('--volume-height:170px');
    expect(html).toContain('2회독');
  });

  it('표지와 책등은 이미지 요청 전과 이미지가 있는 경우에 같은 칸을 확보한다', () => {
    const books = [
      makeBook({ id: 'spine', shelf_height_mm: 188 }),
      makeBook({
        id: 'cover',
        shelf_height_mm: 188,
        shelf_cover_aspect: 270 / 400,
        rating: 5,
      }),
      makeBook({
        id: 'wide-cover',
        shelf_height_mm: 222,
        shelf_cover_aspect: 359 / 400,
        rating: 5,
      }),
    ];
    const deferred = renderToStaticMarkup(
      <PublicBookShelf books={books} compact deferOffscreenImages />
    );
    const eager = renderToStaticMarkup(
      <PublicBookShelf books={books} compact />
    );

    expect(deferred).toContain('data-shelf-placeholder="spine"');
    expect(deferred).toContain('data-shelf-placeholder="cover"');
    for (const html of [deferred, eager]) {
      expect(html).toContain('--volume-height:181px;--volume-width:26px');
      expect(html).toContain('--volume-height:181px;--volume-width:122.175px');
      expect(html).toContain('--volume-height:214px;--volume-width:192.065px');
    }
  });

  it('일반 서재는 실물 두께를 유지하면서 얇은 책등 링크를 넓힌다', () => {
    const books = [
      makeBook({ id: 'scan', thickness_mm: 20 }),
      makeBook({ id: 'text', thickness_mm: 12, spine_image: null }),
    ];
    const deferred = renderToStaticMarkup(
      <PublicBookShelf
        books={books}
        compact
        physicalSpines
        deferOffscreenImages
      />
    );
    const eager = renderToStaticMarkup(
      <PublicBookShelf books={books} compact physicalSpines />
    );

    expect(deferred).toContain('data-shelf-placeholder="spine"');
    for (const html of [deferred, eager]) {
      expect(html).toContain(
        '--volume-height:203px;--volume-width:19.286px;--item-width:24px'
      );
      expect(html).toContain(
        '--volume-height:203px;--volume-width:11.571px;--item-width:24px'
      );
      expect(html).not.toContain('data-spine-edges');
      expect(html).not.toContain('data-spine-fill');
    }
    expect(deferred).not.toContain('data-spine-extension');
    expect(eager).not.toContain('data-spine-extension');
    const natural = renderToStaticMarkup(
      <PublicBookShelf books={books} compact physicalSpines naturalSpines />
    );
    expect(natural).toContain('--volume-height:203px;--volume-width:19.286px');
    expect(natural).not.toContain('--item-width:24px');
  });

  it('책등 이미지에 인라인 스타일을 넣지 않아 선반 CSS로 비율을 유지한다', () => {
    const img = findImg(
      renderToStaticMarkup(<PublicBookShelf books={[makeBook({})]} />)
    );

    expect(img).toContain('src=');
    // next/image 가 기본으로 넣는 style 은 color 뿐이다. width·object-fit 이
    // 인라인으로 들어가면 선반 CSS의 배치 규칙을 덮어쓴다.
    expect(img).not.toMatch(/style="[^"]*width/);
    expect(img).not.toMatch(/object-fit/);
  });

  it('책등 이미지가 없는 책은 두께로 폭을 만든다 — 늘어날 이미지가 없으니 안전하다', () => {
    const html = renderToStaticMarkup(
      <PublicBookShelf
        books={[
          makeBook({ id: 'thin', spine_image: null }),
          makeBook({ id: 'thick', spine_image: null, thickness_mm: 32 }),
        ]}
      />
    );

    expect(html).toContain('--volume-width:24px');
    expect(html).toContain(`--volume-width:${shelfSpineWidthPx(32)}px`);
  });
});

// 위 makeBook 은 id 가 'b1' 고정이라 두 권 이상이면 key 가 겹친다 → 여기선 createTestBook
describe('PublicBookShelf — 책장 강화', () => {
  it('읽는 중인 책은 선반 끝에 책갈피와 함께, 접근명에 "읽는 중"', () => {
    const done = createTestBook({ title: '다 읽은 책' });
    const reading = createTestBook({
      title: '읽고 있는 책',
      status: 'reading',
    });
    const html = renderToStaticMarkup(
      <PublicBookShelf
        books={[done]}
        readingBooks={[reading]}
        username='me'
        compact
      />
    );
    expect(html.indexOf('다 읽은 책')).toBeLessThan(
      html.indexOf('읽고 있는 책')
    );
    expect(html).toContain('data-bookmark');
    expect(html).toContain('aria-label="읽고 있는 책 (읽는 중)"');
  });

  it('책마다 제목 말풍선, 명판은 장식', () => {
    const html = renderToStaticMarkup(
      <PublicBookShelf
        books={[createTestBook({ title: '말풍선 책', rating: 3 })]}
        plateLabel='2026'
        username='me'
        compact
      />
    );
    expect(html).toContain('role="tooltip"');
    expect(html).toContain('말풍선 책 · 3점');
    expect(html).toMatch(/aria-hidden="true"[^>]*>2026</);
  });

  it('말풍선 글자는 안쪽 칸에서 3줄로 자른다 — 여백이 있는 바깥 칸에서 자르면 4번째 줄이 아래 여백으로 비친다', () => {
    const html = renderToStaticMarkup(
      <PublicBookShelf
        books={[createTestBook({ title: '긴 제목', rating: 3 })]}
        username='me'
      />
    );
    expect(html).toMatch(
      /role="tooltip"[^>]*><span data-tip-text[^>]*>긴 제목 · 3점</
    );
  });

  it('인생책은 말풍선에 "인생책"을 보이지 않게 — 제목만. 화면낭독기에는 읽힌다(aria-describedby 가 말풍선을 읽는다)', () => {
    const html = renderToStaticMarkup(
      <PublicBookShelf
        books={[
          createTestBook({ title: '최고의 책', rating: 5, is_life_book: true }),
        ]}
        username='me'
      />
    );
    expect(html).toMatch(/data-tip-text[^>]*>최고의 책</);
    // 말풍선(링크의 설명) 안에 화면에는 안 보이는 "인생책"
    expect(html).toMatch(
      /role="tooltip"[\s\S]*?<span class="sr-only">[^<]*인생책<\/span>[\s\S]*?<\/span>/
    );
  });

  it('가운데 정렬 — 사용자 결정(2026-10-14)으로 왼쪽 채우기를 되돌린다', () => {
    const html = renderToStaticMarkup(
      <PublicBookShelf books={[createTestBook()]} username='me' />
    );
    expect(html).toContain('data-align="center"');
  });
});

describe('PublicBookShelf 나만 보기 커버', () => {
  it('내 책장에서는 검수 중인 책도 원본과 자물쇠를 표시한다', () => {
    const html = renderToStaticMarkup(
      <PublicBookShelf
        books={[
          createTestBook({
            title: '나만의 책',
            rating: 5,
            cover_image: 'https://example.com/mine.jpg',
            is_public: false,
            catalog_review_status: 'pending',
          }),
        ]}
        isOwner
        username='me'
      />
    );
    expect(html).not.toContain('data-quilt');
    expect(html).toContain('mine.jpg');
    expect(html).toContain('data-private-lock="owner"');
    expect(html).toContain('나만의 책');
    expect(html).toContain('검수 중');
  });

  it('방문자에게 가린 비공개 책은 북커버만 — 링크도 제목도 없이 "비공개 도서"', () => {
    const html = renderToStaticMarkup(
      <PublicBookShelf
        username='hj'
        books={[
          makeBook({
            id: 'private-0',
            title: '비공개 도서',
            is_public: false,
            is_masked: true,
          }),
        ]}
      />
    );

    expect(html).toContain('data-quilt');
    expect(html).not.toContain('href=');
    expect(html).toContain('data-private-lock="masked"');
    expect(html).toContain('비공개 도서');
    expect(html).not.toContain('나만 보기');
  });

  it('비공개 책등은 본인에게만 원본과 상세 링크를 보여 준다', () => {
    const book = createTestBook({
      id: 'secret-id', title: '비밀 기록', rating: 3, is_public: false,
      spine_image: 'https://example.com/secret-spine.jpg',
    });
    const owner = renderToStaticMarkup(<PublicBookShelf isOwner books={[book]} username='me' />);
    expect(owner).toContain('data-private-books');
    expect(owner).toContain('data-clarity-mask="true"');
    expect(owner).toContain('secret-spine.jpg');
    expect(owner).toContain('나만 보기');
    expect(owner).toContain('data-private-lock="owner"');
    expect(owner).toContain('href=');
    const guest = renderToStaticMarkup(<PublicBookShelf books={[book]} username='me' />);
    expect(guest).not.toContain('data-private-books');
    expect(guest).toContain('data-private-lock="masked"');
    expect(guest).not.toMatch(/비밀 기록|secret-id|secret-spine|href=|3점/);
  });

  it('공개 책에는 씌우지 않는다', () => {
    const html = renderToStaticMarkup(
      <PublicBookShelf
        books={[createTestBook({ is_public: true })]}
        username='me'
      />
    );
    expect(html).not.toContain('data-quilt');
  });
});

describe('PublicBookShelf — 끝칸(trailingSlot)', () => {
  it('넘겨준 끝칸을 마지막 책 다음 칸으로 세운다', () => {
    const html = renderToStaticMarkup(
      <PublicBookShelf
        books={[createTestBook({ id: 'a' })]}
        trailingSlot={<span data-slot>도서 추가</span>}
      />
    );

    const lastLi = html.split('<li').at(-1) ?? '';
    expect(lastLi).toContain('data-slot');
  });

  it('끝칸이 없으면 칸을 만들지 않는다 — 방문자 화면', () => {
    const html = renderToStaticMarkup(
      <PublicBookShelf books={[createTestBook({ id: 'a' })]} />
    );

    expect(html.split('<li').length - 1).toBe(1);
  });
});

describe('PublicBookShelf 북엔드(분야순)', () => {
  const books = [
    makeBook({ id: 'a1', category: '소설' }),
    makeBook({ id: 'a2', category: '소설' }),
    makeBook({ id: 'b1', category: '인문' }),
  ];
  const byCategory = (book: Book) => book.category ?? '기타';

  it('이어진 같은 값마다 첫 권 순번에 이름·권수를 단다', () => {
    expect([...findBookends(books, byCategory)]).toEqual([
      [0, { label: '소설', count: 2 }],
      [2, { label: '인문', count: 1 }],
    ]);
  });

  it('북엔드는 첫 권과 같은 칸(li) 안에 선다 — 줄 끝에 혼자 남지 않게', () => {
    const html = renderToStaticMarkup(
      <PublicBookShelf books={books} groupBy={byCategory} />
    );
    expect((html.match(/data-bookend/g) ?? []).length).toBe(2);
    // li 를 연 직후 북엔드가 오고, 같은 li 안에 첫 권 링크가 이어진다
    expect(html).toMatch(
      /<li[^>]*><span data-bookend[^>]*>.*?소설.*?2권.*?<a /
    );
  });

  it('groupBy 가 없으면 북엔드를 그리지 않는다', () => {
    expect(
      renderToStaticMarkup(<PublicBookShelf books={books} />)
    ).not.toContain('data-bookend');
  });
});

describe('PublicBookShelf 인생책 왕관', () => {
  it('인생책 표지에만 왕관을 씌운다 — 5점 표지와 구분', () => {
    const html = renderToStaticMarkup(
      <PublicBookShelf
        books={[
          makeBook({ id: 'life', is_life_book: true, rating: 5 }),
          makeBook({ id: 'five', rating: 5 }),
        ]}
      />
    );
    expect((html.match(/data-crown/g) ?? []).length).toBe(1);
  });

  it('가린 책(비공개)에는 왕관이 없다 — 인생책인지도 드러내지 않는다', () => {
    const html = renderToStaticMarkup(
      <PublicBookShelf
        books={[
          makeBook({
            id: 'masked',
            is_life_book: true,
            is_masked: true,
            is_public: false,
          }),
        ]}
      />
    );
    expect(html).not.toContain('data-crown');
  });
});

describe('PublicBookShelf — 모두 보기(paginate)', () => {
  // 기본 글자 책등 28px → 넓은 화면(1100) 한 단 36권, 폰(358) 한 단 12권
  const books = Array.from({ length: 120 }, (_, i) =>
    createTestBook({ id: `p${i}`, title: `책 ${i}`, rating: 3 })
  );
  const countItems = (html: string) => (html.match(/<li/g) ?? []).length;

  it('서버 첫 그림은 넓은 화면 3단까지만 그리고 나머지는 "모두 보기" 버튼으로 남긴다', () => {
    const html = renderToStaticMarkup(
      <PublicBookShelf books={books} paginate />
    );
    expect(countItems(html)).toBe(108);
    expect(html).toContain('모두 보기');
    expect(html).toContain('120권 중');
  });

  it('폰 어림을 넘는 책에는 폰에서만 숨기는 표시를 단다(첫 그림이 길었다 줄지 않게)', () => {
    const html = renderToStaticMarkup(
      <PublicBookShelf books={books} paginate />
    );
    expect(html).toContain('narrowHidden');
  });

  it('paginate 를 안 주면 지금처럼 전부 그린다', () => {
    const html = renderToStaticMarkup(<PublicBookShelf books={books} />);
    expect(countItems(html)).toBe(120);
    expect(html).not.toContain('모두 보기');
  });

  it('넓은 화면에 100권이 들어가면 좁은 화면에만 더 보기를 남긴다', () => {
    const html = renderToStaticMarkup(
      <PublicBookShelf books={books.slice(0, 100)} paginate />
    );
    expect(countItems(html)).toBe(100);
    expect(html).toContain('moreNarrowOnly');
  });

  it('한 번에 다 들어가면 모두 보기 버튼을 그리지 않는다', () => {
    const html = renderToStaticMarkup(
      <PublicBookShelf books={books.slice(0, 5)} paginate />
    );
    expect(countItems(html)).toBe(5);
    expect(html).not.toContain('모두 보기');
  });
});

describe('PublicBookShelf — 100권씩 더 보기(HJ 2026-12-03)', () => {
  // 이미지 책등 300권(가상화 기준 300권 이하): 넓은 화면(1100) 한 단 36권 → 첫 쪽 108권
  const books = Array.from({ length: 300 }, (_, i) =>
    createTestBook({ id: `q${i}`, title: `책 ${i}`, rating: 3 })
  );

  it('남은 책이 100권보다 많으면 "다음 100권 보기"', () => {
    const html = renderToStaticMarkup(
      <PublicBookShelf books={books} paginate />
    );
    expect(html).toContain('다음 100권 보기');
    expect(html).toContain('300권 중');
  });
});

it('가상화하는 대형 책장도 서버 응답에 첫 책 링크를 남긴다', async () => {
  const books = Array.from({ length: 301 }, (_, i) =>
    createTestBook({ id: 'large-' + i, title: '가상책 ' + i })
  );
  const stream = await renderToReadableStream(
    <PublicBookShelf books={books} paginate />
  );
  await stream.allReady;
  const html = await new Response(stream).text();
  expect(html).toContain('/books/large-0');
  expect(html).not.toContain('/books/large-300');
});

it('제목형 책등의 표지 대표색과 글자 대비를 적용하고 두 자리 권 번호를 묶는다', () => {
  const book = makeBook({
    is_public: true,
    title: '나루토 37',
    spine_image: null,
    shelf_spine_color: '#123456',
  });
  const html = renderToStaticMarkup(
    <PublicBookShelf books={[book]} physicalSpines />
  );
  expect(html).toContain('fill="#123456"');
  expect(html).toContain('fill="#ffffff"');
  expect(html).toContain('>37</tspan>');
  expect(
    renderToStaticMarkup(
      <PublicBookShelf books={[{ ...book, is_masked: true }]} physicalSpines />
    )
  ).not.toContain('#123456');
});

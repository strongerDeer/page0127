import { describe, expect, it } from 'vitest';

import { createTestBook } from '@/entities/book/model/createTestBook';
import { maskPrivateBooks } from '@/entities/book/model/maskPrivateBook';
import { SPINE_TONE_COLORS } from '@/entities/book/model/spineTone';

import { withSeriesDimensions } from './shelfSeriesDimensions';
import {
  type CatalogBookDimensions,
  compareShelfOrder,
  COVER_WIDTH_MM,
  DEFAULT_HEIGHT_MM,
  DEFAULT_THICKNESS_MM,
  PRIVATE_BOOK_COLOR,
  thicknessMm,
  toDemoShelfBook,
  toShelfBook,
} from './toShelfBook';

describe('두께', () => {
  it('실측 두께가 먼저', () => {
    expect(thicknessMm({ thickness_mm: 26, page_count: 900 })).toBe(26);
  });
  it('두께가 없으면 쪽수로 어림한다', () => {
    expect(thicknessMm({ thickness_mm: null, page_count: 300 })).toBe(17);
  });
  it('둘 다 없으면 기본값', () => {
    expect(thicknessMm({ thickness_mm: null, page_count: null })).toBe(
      DEFAULT_THICKNESS_MM
    );
  });
  it('확인된 두께는 추정 범위 밖이어도 보존한다', () => {
    expect(thicknessMm({ thickness_mm: 2, page_count: null })).toBe(2);
    expect(thicknessMm({ thickness_mm: 120, page_count: null })).toBe(120);
  });
});

describe('toShelfBook', () => {
  it('판형은 ISBN 치수를 쓰고 기록한 책등 두께가 카탈로그보다 우선한다', () => {
    const dimensions = { width_mm: 128, height_mm: 198, thickness_mm: 23 };
    const cover = toShelfBook(
      createTestBook({ rating: 5, thickness_mm: 26 }),
      dimensions
    );
    const spine = toShelfBook(
      createTestBook({ rating: 4, thickness_mm: null }),
      dimensions
    );
    expect(cover).toMatchObject({ w: 128, h: 198, spine: { w: 26 } });
    expect(spine).toMatchObject({ w: 23, h: 198 });
  });

  it('실제 종이책 ISBN으로 큰글씨판, 양장본, 기술서의 표지와 책등 비율을 반영한다', () => {
    // YES24 item details: 37533966, 133293735, 123161563.
    const hardcover = { width_mm: 152, height_mm: 223, thickness_mm: 27 };
    const largePrint = { width_mm: 205, height_mm: 297, thickness_mm: 20 };
    const technical = { width_mm: 188, height_mm: 240, thickness_mm: 38 };
    const titans = toShelfBook(
      createTestBook({ isbn: '9791158510619', rating: 4 }),
      hardcover
    );
    const titansLarge = toShelfBook(
      createTestBook({ isbn: '9791158512989', rating: 5 }),
      largePrint
    );
    const react = toShelfBook(
      createTestBook({ isbn: '9791158394646', rating: 5 }),
      technical
    );

    expect(titans).toMatchObject({ kind: 'spine', h: 223, w: 27 });
    expect(titansLarge).toMatchObject({ kind: 'cover', h: 285 });
    expect(titansLarge.w / titansLarge.h).toBeCloseTo(205 / 297);
    expect(titansLarge.spine!.w / titansLarge.h).toBeCloseTo(20 / 297);
    expect(react).toMatchObject({
      kind: 'cover',
      w: 188,
      h: 240,
      spine: { w: 38 },
    });
  });

  it('치수가 없는 책은 ISBN과 관계없이 같은 기본 높이를 쓴다', () => {
    for (const isbn of ['9788936439651', '9788936439652']) {
      expect(toShelfBook(createTestBook({ isbn })).h).toBe(DEFAULT_HEIGHT_MM);
    }
  });

  it('판형 가로만 있으면 가로 비율에 맞춰 높이를 추정한다', () => {
    const shelf = toShelfBook(createTestBook({ rating: 5 }), {
      width_mm: 128,
      height_mm: null,
      thickness_mm: null,
    });
    expect(shelf.w).toBe(128);
    expect(shelf.h).toBeCloseTo(192);
  });

  it('책등 그림이 있으면 그림, 없으면 책 id 로 고정한 색', () => {
    const withSpine = toShelfBook(
      createTestBook({
        id: 'a',
        spine_image: 'https://example.com/spine.jpg',
      })
    );
    expect(withSpine.art).toBe('https://example.com/spine.jpg');

    const plain = toShelfBook(createTestBook({ id: 'b', spine_image: null }));
    expect(plain.art).toBeNull();
    expect(SPINE_TONE_COLORS).toContain(plain.color);
    // 같은 책은 언제 그려도 같은 색
    expect(toShelfBook(createTestBook({ id: 'b' })).color).toBe(plain.color);
  });

  it('가린 비공개 책은 그림 없이 같은 색 하나로만 — 무슨 책인지 드러나지 않는다', () => {
    const [masked] = maskPrivateBooks(
      [
        {
          isbn: '9788936439651',
          status: 'completed',
          read_count: 1,
          completed_date: '2026-01-01',
          completed_year: 2026,
          created_at: '2026-01-01T00:00:00Z',
        },
      ],
      'user'
    );
    const shelf = toShelfBook(masked);
    expect(shelf.art).toBeNull();
    expect(shelf.color).toBe(PRIVATE_BOOK_COLOR);
    expect(shelf.h).toBe(DEFAULT_HEIGHT_MM);
    expect(shelf.id).not.toContain('9788936439651');
  });
});

describe('시리즈 판형', () => {
  const volume = (title: string, isbn: string, pageCount = 192) =>
    createTestBook({
      title,
      isbn,
      author: '작가 이름',
      publisher: '출판사',
      rating: 4,
      page_count: pageCount,
      thickness_mm: null,
    });

  it('실측치가 없어도 같은 시리즈는 높이가 같고 두께는 각 권의 쪽수에 따른다', () => {
    const books = [
      volume('나루토 NARUTO 1', '9788936439651'),
      volume('나루토 naruto 2권', '9788936439652', 256),
      volume('나루토 NARUTO ３ (완결)', '9788936439653'),
    ];
    const catalog = withSeriesDimensions(books, new Map());
    const shelf = books.map((book) =>
      toShelfBook(book, catalog.get(book.isbn))
    );

    expect(new Set(shelf.map(({ h }) => h)).size).toBe(1);
    expect(shelf[0].w).not.toEqual(shelf[1].w);
  });

  it('표시 높이는 동률이면 큰 쪽으로 통일하고 원본 치수와 별도 판본을 보존한다', () => {
    const first = volume('만화 시리즈 1', '1');
    const second = volume('만화 시리즈 2', '2');
    const third = volume('만화 시리즈 3', '3');
    const special = volume('만화 시리즈 특별판 4', '4');
    const collected = volume('만화 시리즈 완전판 5', '5');
    const books = [first, second, third, special, collected];
    const small = { width_mm: 112, height_mm: 175, thickness_mm: 17 };
    const large = { width_mm: 128, height_mm: 198, thickness_mm: 20 };
    const catalog = new Map([
      [first.isbn, small],
      [third.isbn, large],
      [special.isbn, small],
      [collected.isbn, small],
    ]);

    const result = withSeriesDimensions(books, catalog);
    expect(withSeriesDimensions([...books].reverse(), catalog)).toEqual(result);
    expect(result.get(first.isbn)).toEqual({ ...small, seriesHeight: 198 });
    expect(result.get(second.isbn)?.seriesHeight).toBe(198);
    expect(result.get(third.isbn)).toEqual({ ...large, seriesHeight: 198 });
    expect(result.get(special.isbn)).toEqual(small);
    expect(result.get(collected.isbn)).toEqual(small);
    expect(catalog.get(first.isbn)?.height_mm).toBe(175);
    expect(catalog.has(second.isbn)).toBe(false);
  });

  it('높이는 최빈값으로 맞추고 두께는 각 권의 값을 보존한다', () => {
    const books = [
      volume('NARUTO 나루토 1', '1'),
      volume('NARUTO 나루토 2', '2'),
      volume('NARUTO 나루토 3', '3'),
      volume('NARUTO 나루토 4', '4', 180),
    ];
    const catalog = new Map<string, CatalogBookDimensions>([
      ['1', { width_mm: 124, height_mm: 176, thickness_mm: 17 }],
      ['2', { width_mm: 124, height_mm: 176, thickness_mm: 18 }],
      ['3', { width_mm: 128, height_mm: 188, thickness_mm: 20 }],
      ['4', { width_mm: 128, height_mm: null, thickness_mm: null }],
    ]);
    const result = withSeriesDimensions(books, catalog);
    const rendered = books.map((book) =>
      toShelfBook(book, result.get(book.isbn))
    );

    expect(rendered.map(({ h }) => h)).toEqual([176, 176, 176, 176]);
    expect(rendered.map(({ w }) => w)).toEqual([17, 18, 20, 11]);
    expect(result.get('3')?.width_mm).toBe(128);
    expect(result.get('4')?.width_mm).toBe(128);
  });

  it('세로 치수가 하나도 없으면 대표 가로로 높이를 통일한다', () => {
    const books = ['1', '2', '3'].map((id) => volume('시리즈 ' + id, id));
    const catalog = new Map(
      books.map(({ isbn }) => [
        isbn,
        {
          width_mm: isbn === '3' ? 124 : 128,
          height_mm: null,
          thickness_mm: null,
        },
      ])
    );
    const result = withSeriesDimensions(books, catalog);
    expect(
      books.map((book) => toShelfBook(book, result.get(book.isbn)).h)
    ).toEqual([192, 192, 192]);
  });

  it('나루토 49·57·37권은 표지와 책등 모두 같은 높이로 보이고 표지 비율이 유지된다', () => {
    const books = [
      volume('나루토 49', '9791136299505'),
      volume('나루토 57', '9791136298232'),
      volume('나루토 37', '9791136298201'),
    ];
    const sizes = withSeriesDimensions(
      books,
      new Map([
        ['9791136298232', { width_mm: 128, height_mm: 188, thickness_mm: 20 }],
      ])
    );
    const spines = books.map((book) => toShelfBook(book, sizes.get(book.isbn)));
    expect(spines.map((b) => [b.h, b.w])).toEqual([
      [188, 20],
      [188, 20],
      [188, 20],
    ]);
    const cover = toShelfBook(
      { ...books[0], rating: 5 },
      sizes.get(books[0].isbn)
    );
    expect(cover.h).toBe(188);
    expect(cover.w / cover.h).toBeCloseTo(124 / 176);
    expect(sizes.get(books[0].isbn)?.height_mm).toBe(176);
  });
  it('같은 판형에서 두 권 이상이 일치해야 쪽수보다 우선한다', () => {
    const books = ['1', '2', '3'].map((id) => volume('시리즈 ' + id, id));
    const size = { width_mm: 128, height_mm: 188, thickness_mm: 20 };
    for (const other of [20, 22]) {
      const dims = withSeriesDimensions(
        books,
        new Map([
          ['1', size],
          ['2', { ...size, thickness_mm: other }],
        ])
      );
      expect(dims.get('3')?.thickness_mm).toBeNull();
      expect(toShelfBook(books[2], dims.get('3')).w).toBeCloseTo(
        other === 20 ? 20 : 11.6
      );
    }
  });
  it('같은 권의 중복판과 출판사나 판형 이름이 다른 책은 묶지 않는다', () => {
    const first = volume('만화 시리즈 1', '9788936439651');
    const duplicate = volume('만화 시리즈 1권', '9788936439652');
    const collected = volume('만화 시리즈 완전판 2', '9788936439653');
    const otherPublisher = {
      ...volume('만화 시리즈 2', '9788936439654'),
      publisher: '다른 출판사',
    };

    expect(
      withSeriesDimensions(
        [first, duplicate, collected, otherPublisher],
        new Map()
      ).size
    ).toBe(0);
  });
});

describe('표지로 세우기(공개 서재와 같은 isTopRated)', () => {
  it('5점이면 표지가 앞을 보고, YES24 표지는 가장 작은 사본(M)을 쓴다', () => {
    const shelf = toShelfBook(
      createTestBook({
        rating: 5,
        cover_image: 'https://image.yes24.com/goods/12345/XL',
      })
    );
    expect(shelf.kind).toBe('cover');
    expect(shelf.w / shelf.h).toBeCloseTo(COVER_WIDTH_MM / DEFAULT_HEIGHT_MM);
    expect(shelf.art).toBe('https://image.yes24.com/goods/12345/M');
  });

  it('인생책이면 별점이 낮아도 표지', () => {
    expect(
      toShelfBook(createTestBook({ rating: 3, is_life_book: true })).kind
    ).toBe('cover');
  });

  it('4점 이하·미평가는 책등', () => {
    expect(toShelfBook(createTestBook({ rating: 4 })).kind).toBe('spine');
    expect(toShelfBook(createTestBook({ rating: null })).kind).toBe('spine');
  });
});

describe('꽂는 순서', () => {
  it('먼저 다 읽은 책이 먼저 — 첫 책이 첫자리에 남는다', () => {
    const books = [
      createTestBook({ id: 'new', completed_date: '2026-12-01' }),
      createTestBook({ id: 'old', completed_date: '2025-03-02' }),
      createTestBook({
        id: 'year-only',
        completed_date: null,
        completed_year: 2024,
        created_at: '2026-06-01T00:00:00Z',
      }),
      createTestBook({
        id: 'nodate',
        completed_date: null,
        created_at: '2026-06-01T00:00:00Z',
      }),
    ];
    expect([...books].sort(compareShelfOrder).map((b) => b.id)).toEqual([
      'year-only',
      'old',
      'nodate',
      'new',
    ]);
  });
});

describe('데모 책', () => {
  it('데모 표시와 id 접두어를 붙인다', () => {
    const demo = toDemoShelfBook({
      id: 'x',
      title: '혼모노',
      kind: 'spine',
      w: 25,
      h: 188,
      color: [170, 118, 89],
      art: 'data:image/jpeg;base64,AAA',
    });
    expect(demo).toMatchObject({
      id: 'demo-x',
      demo: true,
      color: 'rgb(170,118,89)',
    });
  });
});

it('책장과 눕힌 책에 같은 사진 비율과 제본 배경을 전달한다', () => {
  const b = createTestBook({
    rating: 3,
    is_public: true,
    thickness_mm: 30,
    spine_image: 's.jpg',
    shelf_spine: { aspect: 0.085 },
  });
  const size = { width_mm: 128, height_mm: 188, thickness_mm: 30 };
  expect(toShelfBook(b, size).w).toBeCloseTo(188 * 0.085);
  const sides = { color: '#221123', lower: '#ccddee', split: 0.72 };
  const filled = { ...b, shelf_spine: { aspect: 0.085, sides } };
  expect(toShelfBook(filled, size)).toMatchObject({ w: 30, binding: sides });
  expect(
    toShelfBook({ ...filled, rating: 5, cover_image: 'cover.jpg' }, size).spine
  ).toMatchObject({ w: 30, binding: sides });
});

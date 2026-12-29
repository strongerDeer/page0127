import { describe, expect, it, vi } from 'vitest';

import { createClient } from '@/shared/config/supabase/server';

import { createTestBook } from '@/entities/book/model/createTestBook';

import { getLibraryBooks, getLibraryBooksOrNull } from './getLibraryBooks';
import { getShelfCoverAspects } from './getShelfCoverAspects';

vi.mock('server-only', () => ({}));
vi.mock('./getShelfCoverAspects', () => ({
  getShelfCoverAspects: vi.fn().mockResolvedValue(new Map()),
}));
vi.mock('@/shared/config/supabase/server', () => ({ createClient: vi.fn() }));

const sampleBooks = () =>
  ['1', '2', '3', '4', '5'].map((isbn) =>
    createTestBook({
      isbn,
      title: '나루토 ' + isbn,
      author: '작가',
      publisher: isbn === '4' ? '다른 출판사' : '출판사',
      is_public: isbn !== '5',
    })
  );

const prepare = (books = sampleBooks(), error: Error | null = null) => {
  const lookup = vi.fn().mockResolvedValue({
    data: [
      { isbn: '1', width_mm: 128, height_mm: 188, thickness_mm: 20 },
      { isbn: '2', width_mm: 128, height_mm: 188, thickness_mm: 21 },
    ],
    error: null,
  });
  const query = {
    select: () => query,
    eq: () => query,
    order: () => query,
    range: () => query,
    data: books,
    error,
    in: lookup,
  };
  vi.mocked(createClient).mockResolvedValue({
    from: () => query,
  } as unknown as Awaited<ReturnType<typeof createClient>>);
  return lookup;
};

describe('서재 판형 조회', () => {
  it('공개 도서의 판형을 일괄 조회하고 같은 시리즈의 누락값을 채운다', async () => {
    const lookup = prepare();
    const result = await getLibraryBooksOrNull('reader', false);
    expect(lookup).toHaveBeenCalledExactlyOnceWith('isbn', [
      '1',
      '2',
      '3',
      '4',
    ]);
    expect(result?.map((b) => b.shelf_height_mm)).toEqual([
      188,
      188,
      188,
      210,
      undefined,
    ]);
  });
  it('나루토 60권 모두 같은 대표 높이로 표시한다', async () => {
    const books = Array.from({ length: 60 }, (_, i) =>
      createTestBook({
        isbn: String(i + 1),
        title: 'NARUTO 나루토 ' + (i + 1),
        author: '작가',
        publisher: '출판사',
        is_public: true,
      })
    );
    const lookup = prepare(books);
    lookup.mockResolvedValueOnce({
      data: [
        ...[50, 52, 53, 54, 55].map((n) => ({
          isbn: String(n),
          width_mm: 124,
          height_mm: 176,
          thickness_mm: 17,
        })),
        ...[51, 56, 57, 58, 59, 60].map((n) => ({
          isbn: String(n),
          width_mm: 128,
          height_mm: 188,
          thickness_mm: 20,
        })),
      ],
      error: null,
    });
    const result = await getLibraryBooksOrNull('reader', true);
    expect(result?.map((book) => book.shelf_height_mm)).toEqual(
      Array(60).fill(188)
    );
  });

  it('앞표지 원본 비율이 우선이고 확인된 판본은 카탈로그 판형 누락을 보완한다', async () => {
    const books = [
      createTestBook({ id: 'leadership', isbn: '9791130609966', rating: 5 }),
      createTestBook({ id: 'almond', isbn: '9788936434267', rating: 5 }),
      createTestBook({
        id: 'private',
        isbn: '9791130609966',
        rating: 5,
        is_public: false,
      }),
    ];
    const lookup = prepare(books);
    lookup.mockResolvedValueOnce({
      data: [{ isbn: '9791130609966', width_mm: null, height_mm: null }],
      error: null,
    });
    vi.mocked(getShelfCoverAspects).mockResolvedValueOnce(
      new Map([['leadership', 270 / 400]])
    );
    const result = await getLibraryBooksOrNull('reader', false);
    expect(
      result?.map(({ shelf_height_mm, shelf_cover_aspect }) => [
        shelf_height_mm,
        shelf_cover_aspect,
      ])
    ).toEqual([
      [188, 270 / 400],
      [195, 134 / 195],
      [undefined, undefined],
    ]);
  });

  it('등록 두께와 확인된 ISBN의 실물 두께를 일반 서재에 사용한다', async () => {
    const isbnList = [
      '9788937460449',
      '9791188248674',
      '9791187165460',
      '9788966261192',
      'unmeasured',
      'catalog-only',
      'already-recorded',
      'private',
    ];
    const books = isbnList.map((isbn) =>
      createTestBook({
        isbn,
        is_public: isbn !== 'private',
        thickness_mm: isbn === 'already-recorded' ? 33 : null,
      })
    );
    const lookup = prepare(books);
    lookup.mockResolvedValueOnce({
      data: [
        {
          isbn: 'catalog-only',
          width_mm: null,
          height_mm: null,
          thickness_mm: 31,
        },
        {
          isbn: 'already-recorded',
          width_mm: null,
          height_mm: null,
          thickness_mm: 32,
        },
        { isbn: 'private', width_mm: null, height_mm: null, thickness_mm: 10 },
      ],
      error: null,
    });

    const result = await getLibraryBooksOrNull('reader', false);
    expect(result?.map((book) => book.thickness_mm)).toEqual([
      20,
      30,
      15,
      12,
      null,
      31,
      33,
      null,
    ]);
  });

  it('시리즈 관계가 아직 없으면 같은 공개 조건과 범위로 책 목록을 읽는다', async () => {
    const books = sampleBooks().filter((book) => book.is_public);
    const read = vi
      .fn()
      .mockImplementationOnce((resolve) =>
        resolve({ data: null, error: { code: 'PGRST200' } })
      )
      .mockImplementationOnce((resolve) =>
        resolve({ data: books, error: null })
      );
    const query = {
      select: vi.fn<(...args: unknown[]) => unknown>().mockReturnThis(),
      eq: vi.fn<(...args: unknown[]) => unknown>().mockReturnThis(),
      order: () => query,
      range: vi.fn<(...args: unknown[]) => unknown>().mockReturnThis(),
      then: read,
    };
    vi.mocked(createClient).mockResolvedValue({
      from: (table: string) =>
        table === 'books'
          ? query
          : { select: () => ({ in: async () => ({ data: [], error: null }) }) },
    } as unknown as Awaited<ReturnType<typeof createClient>>);

    const result = await getLibraryBooksOrNull('reader', true);

    expect(result?.map((book) => book.id)).toEqual(
      books.map((book) => book.id)
    );
    expect(query.select.mock.calls).toEqual([
      [expect.stringContaining('reading_catalog_series')],
      [expect.not.stringContaining('reading_catalog_series')],
    ]);
    expect(query.eq.mock.calls).toEqual([
      ['user_id', 'reader'],
      ['is_public', true],
      ['user_id', 'reader'],
      ['is_public', true],
    ]);
    expect(query.range.mock.calls).toEqual([
      [0, 999],
      [0, 999],
    ]);
  });

  it('자라는 서재에서 조회 실패를 빈 서재로 표시하지 않는다', async () => {
    prepare([]);
    expect(await getLibraryBooks('reader', false)).toEqual([]);
    prepare([], new Error('query failed'));
    expect(await getLibraryBooks('reader', false)).toBeNull();
    vi.mocked(createClient).mockRejectedValueOnce(new Error('offline'));
    expect(await getLibraryBooks('reader', true)).toBeNull();
  });

  it('자라는 서재는 시리즈 서지를 받아오고 판형은 중복 조회하지 않는다', async () => {
    const catalog_series = {
      series_name: '바다 탐정 (개정판)',
      series_publisher: '출판사',
      series_volume: 2,
      series_provider_id: 5,
      title: '바다 탐정 2 (개정판)',
      author: '작가',
    };
    const books = [createTestBook({ catalog_series })];
    const lookup = prepare(books);
    const select = vi.spyOn((await createClient()).from('books'), 'select');
    vi.mocked(getShelfCoverAspects).mockClear();
    expect(await getLibraryBooks('reader', false)).toEqual(books);
    expect(select).toHaveBeenCalledWith(
      expect.stringContaining('reading_catalog_series')
    );
    expect(lookup).not.toHaveBeenCalled();
    expect(getShelfCoverAspects).not.toHaveBeenCalled();
  });

  it('일반 서재는 연결 실패와 조회 실패를 빈 서재와 구분하고 다음 읽기에서 복구한다', async () => {
    const logger = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      vi.mocked(createClient).mockRejectedValueOnce(new Error('offline'));
      expect(await getLibraryBooksOrNull('reader', true)).toBeNull();
      prepare([], new Error('timed out'));
      expect(await getLibraryBooksOrNull('reader', true)).toBeNull();
      prepare([]);
      expect(await getLibraryBooksOrNull('reader', true)).toEqual([]);
    } finally {
      logger.mockRestore();
    }
  });
});

import { NextRequest } from 'next/server';

import { beforeEach, expect, it, vi } from 'vitest';

import { parseImportText } from '@/features/book-import/model/parseImportText';
import {
  toImportPayload,
  toReviewItems,
} from '@/features/book-import/model/review';

import { POST } from './route';

import type { ProviderBook } from '@/entities/book';

const { insert, getByIsbn, findExisting, upsert, after, catalogUpdate } =
  vi.hoisted(() => ({
    insert: vi.fn(),
    getByIsbn: vi.fn(),
    findExisting: vi.fn(),
    upsert: vi.fn(),
    after: vi.fn(),
    catalogUpdate: vi.fn(),
  }));

vi.mock('next/server', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/server')>()),
  after,
}));

vi.mock('@/shared/api/book-provider', () => ({
  getBookProvider: () => ({ getByIsbn }),
}));

vi.mock('@/shared/config/supabase/admin', () => ({
  createAdminClient: () => {
    const read = {
      eq: () => read,
      not: () => read,
      neq: () => read,
      limit: () => read,
      abortSignal: async () => ({
        data: [
          {
            title: '바다 탐정 12',
            author: '김하늘',
            series_publisher: '파도출판사',
            series_name: '바다 탐정',
            series_volume: 12,
            series_provider_id: 310,
          },
        ],
        error: null,
      }),
    };
    const update = { eq: () => update, is: () => update };
    return {
      from: () => ({
        upsert,
        select: () => read,
        update: (row: object) => {
          catalogUpdate(row);
          return update;
        },
      }),
    };
  },
}));

vi.mock('@/shared/lib/cache/revalidateBookInfoPages', () => ({
  revalidateBookInfoPages: vi.fn(),
}));

vi.mock('../../_helpers/auth', () => ({
  getCurrentUser: async () => ({ user: { id: 'reader' }, error: null }),
  getSupabaseClient: async () => ({
    from: () => ({
      select: () => ({
        eq: () => ({ or: findExisting }),
      }),
      insert,
    }),
  }),
}));

beforeEach(() => {
  vi.resetAllMocks();
  getByIsbn.mockImplementation(async (isbn: string) => ({
    isbn,
    source: 'aladin',
  }));
  findExisting.mockResolvedValue({ data: [], error: null });
  upsert.mockImplementation((rows: { isbn: string }[]) => ({
    select: async () => ({
      data: rows.map(({ isbn }) => ({ isbn })),
      error: null,
    }),
  }));
  insert.mockImplementation((rows: { isbn: string }[]) => ({
    select: async () => ({
      data: rows.map(({ isbn }) => ({ id: isbn, isbn, source: 'aladin' })),
      error: null,
    }),
  }));
});

const importRequest = (books: unknown[]) =>
  new NextRequest('http://localhost/api/books/import', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ books }),
  });

it('CSV의 메모·태그를 내 기록에만 저장하고 빈 공개 값과 이전 API 요청의 기본값을 적용한다', async () => {
  const { rows } = parseImportText(
    [
      '제목,ISBN,공개,메모,태그',
      '공개 책,9788937460449,공개,"비밀 메모\n둘째 줄","소설, 완독"',
      '비공개 책,9791190090018,비공개,,',
      '공개 범위가 비어 있는 책,9788934972464,,,',
    ].join('\n')
  );
  const items = toReviewItems(
    rows,
    rows.map(({ isbn }) => ({
      candidates: [{ isbn } as ProviderBook],
      picked: 0,
    }))
  );
  const books = toImportPayload(items, 'completed', () => false);
  const {
    is_public: _visibility,
    personal_memo: _memo,
    tags: _tags,
    ...legacyBook
  } = books[0];
  const request = importRequest([
    ...books,
    { ...legacyBook, isbn: '9788936434120' },
  ]);

  const response = await POST(request);
  expect(response.status).toBe(201);
  expect(await response.json()).toEqual({
    added: 4,
    skipped: 0,
    failed: 0,
    omitted: [],
  });
  expect(insert).toHaveBeenCalledExactlyOnceWith([
    expect.objectContaining({
      isbn: '9788937460449',
      is_public: true,
      personal_memo: '비밀 메모\n둘째 줄',
      tags: ['소설', '완독'],
    }),
    expect.objectContaining({ isbn: '9791190090018', is_public: false }),
    // CSV의 빈 공개 값은 공개, is_public 없는 이전 API 요청은 비공개다.
    expect.objectContaining({ isbn: '9788934972464', is_public: true }),
    expect.objectContaining({
      isbn: '9788936434120',
      is_public: false,
      personal_memo: null,
      tags: null,
    }),
  ]);
  for (const book of upsert.mock.calls[0][0]) {
    expect(book).not.toHaveProperty('personal_memo');
    expect(book).not.toHaveProperty('tags');
  }
});

it('일괄 등록에서 서버 확인 시리즈를 공용 카탈로그에만 저장한다', async () => {
  const isbn = '9788936434120';
  getByIsbn.mockResolvedValueOnce({
    isbn,
    source: 'yes24',
    publisher: '출판사',
    series: { id: 317, name: '전집', volume: 10 },
  });
  const response = await POST(
    importRequest([{ isbn, status: 'completed', series_name: '사용자 입력' }])
  );
  expect(response.status).toBe(201);
  expect(upsert.mock.calls[0][0][0]).toMatchObject({
    series_name: '전집',
    series_publisher: '출판사',
    series_volume: 10,
    series_provider_id: 317,
  });
  expect(insert.mock.calls[0][0][0]).not.toHaveProperty('series_name');
});

it('일괄 등록한 개정판을 응답 이후 공용 카탈로그에서 같은 권으로 확인한다', async () => {
  const isbn = '9788936434120';
  getByIsbn.mockResolvedValueOnce({
    isbn,
    title: '바다 탐정 12 개정판',
    author: '김하늘',
    publisher: '파도출판사',
    source: 'yes24',
  });
  const response = await POST(importRequest([{ isbn, status: 'completed' }]));
  expect(response.status).toBe(201);
  expect(upsert.mock.calls[0][0][0]).toMatchObject({
    isbn,
    series_name: null,
    series_checked_at: null,
  });
  expect(catalogUpdate).not.toHaveBeenCalled();
  await after.mock.calls[0][0]();
  expect(catalogUpdate).toHaveBeenCalledWith(
    expect.objectContaining({
      series_name: '바다 탐정',
      series_provider_id: 310,
      series_volume: 12,
    })
  );
  expect(insert.mock.calls[0][0][0]).not.toHaveProperty('series_name');
});

it('인생책은 완독 책에만 남기고 별점을 5로 맞춘다', async () => {
  await POST(
    importRequest([
      {
        isbn: '9788937460449',
        status: 'completed',
        rating: 3,
        is_life_book: true,
      },
      {
        isbn: '9791190090018',
        status: 'reading',
        rating: 4,
        is_life_book: true,
      },
      { isbn: '9788934972464', status: 'completed', rating: 4 },
    ])
  );

  expect(insert).toHaveBeenCalledExactlyOnceWith([
    expect.objectContaining({
      isbn: '9788937460449',
      is_life_book: true,
      rating: 5,
    }),
    expect.objectContaining({
      isbn: '9791190090018',
      is_life_book: false,
      rating: null,
    }),
    expect.objectContaining({
      isbn: '9788934972464',
      is_life_book: false,
      rating: 4,
    }),
  ]);
});

it('책 조회 실패, 이미 있는 책, 저장 결과에 없는 책을 요청 ISBN으로 구분한다', async () => {
  getByIsbn.mockResolvedValueOnce(null);
  // 공급자가 요청 ISBN과 다른 ISBN으로 정규화해도 원본 줄을 찾을 수 있어야 한다.
  getByIsbn.mockResolvedValueOnce({ isbn: '9788936434137', source: 'aladin' });
  findExisting.mockResolvedValue({
    data: [{ isbn: '9788936434137' }],
    error: null,
  });
  insert.mockReturnValue({
    select: async () => ({
      data: [{ id: 'saved', isbn: '9788937460449', source: 'aladin' }],
      error: null,
    }),
  });
  const request = importRequest(
    ['9788936434120', '9791190090018', '9788934972464', '9788937460449'].map(
      (isbn) => ({ isbn, status: 'completed' })
    )
  );

  const response = await POST(request);
  expect(response.status).toBe(201);
  expect(await response.json()).toEqual({
    added: 1,
    skipped: 1,
    failed: 2,
    omitted: [
      { isbn: '9788936434120', reason: 'lookupFailed' },
      { isbn: '9791190090018', reason: 'existing' },
      { isbn: '9788934972464', reason: 'saveFailed' },
    ],
  });
});

it('일괄 저장에 실패하면 해당 줄들을 실패로 알리고 HTTP 500을 유지한다', async () => {
  insert.mockReturnValue({
    select: async () => ({ data: null, error: { code: '23514' } }),
  });
  const isbn = '9788937460449';
  const response = await POST(importRequest([{ isbn, status: 'completed' }]));

  expect(response.status).toBe(500);
  expect(await response.json()).toEqual({
    error: '책을 담지 못했어요.',
    result: {
      added: 0,
      skipped: 0,
      failed: 1,
      omitted: [{ isbn, reason: 'saveFailed' }],
    },
  });
});

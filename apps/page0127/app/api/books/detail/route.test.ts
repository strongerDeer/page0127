import { NextRequest } from 'next/server';

import { beforeEach, expect, it, vi } from 'vitest';

import { GET } from './route';

const { table, getByIsbn } = vi.hoisted(() => ({
  table: {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn(),
  },
  getByIsbn: vi.fn(),
}));

vi.mock('../../_helpers/auth', () => ({
  getSupabaseClient: () => ({ from: () => table }),
}));
vi.mock('@/shared/api/book-provider', () => ({
  getBookProvider: () => ({ getByIsbn }),
}));

const isbn = '9788932474272';
const detail = (query: string) =>
  GET(new NextRequest('http://localhost/api/books/detail?' + query));

beforeEach(() => {
  vi.clearAllMocks();
  table.maybeSingle.mockResolvedValue({ data: null, error: null });
  getByIsbn.mockResolvedValue(null);
});

it('공유 표지는 승인된 일반 도서 카탈로그에서만 가져온다', async () => {
  table.maybeSingle.mockResolvedValueOnce({
    error: null,
    data: {
      isbn,
      title: '공개 표지',
      author: '저자',
      publisher: '출판사',
      source_url: null,
      cover_image: '/published.png',
      provider_item_id: '123',
    },
  });
  const response = await detail('view=cover&isbn=' + isbn);
  expect(await response.json()).toMatchObject({
    isbn,
    source: 'yes24',
    coverImage: '/published.png',
    providerItemId: '123',
  });
  expect(table.eq).toHaveBeenCalledWith('source', 'yes24');
  expect(table.eq).toHaveBeenCalledWith('review_status', 'approved');
  expect(getByIsbn).not.toHaveBeenCalled();
});

it('공유용 직접 등록 도서를 거절하고 확인되지 않은 ISBN은 계속 가린다', async () => {
  expect((await detail('view=cover&isbn=manual:sample')).status).toBe(400);
  expect(table.maybeSingle).not.toHaveBeenCalled();
  expect((await detail('view=cover&isbn=' + isbn)).status).toBe(204);
  expect(getByIsbn).toHaveBeenCalledWith(isbn, expect.any(AbortSignal));
});

it('기존 도서 상세 조회의 승인된 직접 등록 도서 경로는 유지한다', async () => {
  expect((await detail('isbn=manual:sample')).status).toBe(204);
  expect(table.eq).toHaveBeenCalledWith('source', 'manual');
  expect(table.eq).toHaveBeenCalledWith('review_status', 'approved');
  expect(getByIsbn).not.toHaveBeenCalled();
});

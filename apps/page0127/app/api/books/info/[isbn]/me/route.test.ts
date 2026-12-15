import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getVerifiedUser } from '@/shared/lib/auth/getVerifiedUser';

import { getConnectedReaders } from '@/widgets/book/api/getBookReaders';

import { getSupabaseClient } from '../../../../_helpers/auth';
import { GET } from './route';

vi.mock('@/shared/lib/auth/getVerifiedUser', () => ({
  getVerifiedUser: vi.fn(),
}));
vi.mock('@/widgets/book/api/getBookReaders', () => ({
  getConnectedReaders: vi.fn(),
}));
vi.mock('../../../../_helpers/auth', () => ({
  getSupabaseClient: vi.fn(),
}));

const isbn = '9791130646381';
const request = () =>
  GET(
    new Request(
      `https://page0127.com/api/books/info/${isbn}/me?fields=membership`
    ),
    { params: Promise.resolve({ isbn }) }
  );

const bookQuery = {
  select: vi.fn().mockReturnThis(),
  eq: vi.fn().mockReturnThis(),
  order: vi.fn().mockReturnThis(),
  limit: vi.fn(),
};
const from = vi.fn(() => bookQuery);

describe('서재 기록 페이지의 내 서재 포함 여부', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getSupabaseClient).mockResolvedValue({
      auth: {},
      from,
    } as unknown as Awaited<ReturnType<typeof getSupabaseClient>>);
  });

  it('같은 ISBN의 최근 내 기록 ID와 상태만 확인하고 메모와 리더를 가져오지 않는다', async () => {
    vi.mocked(getVerifiedUser).mockResolvedValue({
      id: 'viewer',
    } as NonNullable<Awaited<ReturnType<typeof getVerifiedUser>>>);
    bookQuery.limit.mockResolvedValue({
      data: [{ id: 'book', status: 'reading' }],
      error: null,
    });

    const response = await request();

    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    expect(await response.json()).toMatchObject({
      isInLibrary: true,
      record: { id: 'book', status: 'reading' },
      myBook: null,
      readers: { items: [], total: 0 },
    });
    expect(from).toHaveBeenCalledExactlyOnceWith('books');
    expect(bookQuery.select).toHaveBeenCalledExactlyOnceWith('id, status');
    expect(bookQuery.order.mock.calls).toEqual([
      ['updated_at', { ascending: false }],
      ['id', { ascending: false }],
    ]);
    expect(bookQuery.eq.mock.calls).toEqual([
      ['user_id', 'viewer'],
      ['isbn', isbn],
    ]);
    expect(bookQuery.limit).toHaveBeenCalledExactlyOnceWith(1);
    expect(getConnectedReaders).not.toHaveBeenCalled();
  });

  it('도서 상세 버튼과 나의 기록은 같은 재독 기록을 가리킨다', async () => {
    vi.mocked(getVerifiedUser).mockResolvedValue({
      id: 'viewer',
    } as NonNullable<Awaited<ReturnType<typeof getVerifiedUser>>>);
    vi.mocked(getConnectedReaders).mockResolvedValue({ items: [], total: 0 });
    bookQuery.limit.mockResolvedValue({
      data: [
        {
          id: 'my-record',
          status: 'want_to_read',
          book_memos: { memo: '내 메모' },
        },
      ],
      error: null,
    });
    const response = await GET(
      new Request(`https://page0127.com/api/books/info/${isbn}/me`),
      { params: Promise.resolve({ isbn }) }
    );
    expect(bookQuery.eq.mock.calls).toEqual([
      ['user_id', 'viewer'],
      ['isbn', isbn],
    ]);
    expect(bookQuery.order.mock.calls).toEqual([
      ['updated_at', { ascending: false }],
      ['id', { ascending: false }],
    ]);
    expect(bookQuery.limit).toHaveBeenCalledExactlyOnceWith(1);
    expect(bookQuery.select.mock.calls[0][0]).not.toMatch(/\*|description|toc/);
    expect(await response.json()).toMatchObject({
      record: { id: 'my-record', status: 'want_to_read' },
      myBook: { status: 'want_to_read', personal_memo: '내 메모' },
    });
  });

  it('비로그인 상태에서는 서재를 읽지 않는다', async () => {
    vi.mocked(getVerifiedUser).mockResolvedValue(null);
    const response = await request();
    expect(response.status).toBe(200);
    expect(await response.json()).toBeNull();
    expect(from).not.toHaveBeenCalled();
  });
});

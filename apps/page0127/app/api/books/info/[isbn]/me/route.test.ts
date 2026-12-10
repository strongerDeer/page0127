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

  it('본인 ISBN의 존재 여부만 확인하고 메모와 리더를 가져오지 않는다', async () => {
    vi.mocked(getVerifiedUser).mockResolvedValue({
      id: 'viewer',
    } as NonNullable<Awaited<ReturnType<typeof getVerifiedUser>>>);
    bookQuery.limit.mockResolvedValue({ data: [{ id: 'book' }], error: null });

    const response = await request();

    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    expect(await response.json()).toMatchObject({
      isInLibrary: true,
      myBook: null,
      readers: { items: [], total: 0 },
    });
    expect(from).toHaveBeenCalledExactlyOnceWith('books');
    expect(bookQuery.select).toHaveBeenCalledExactlyOnceWith('id');
    expect(bookQuery.eq.mock.calls).toEqual([
      ['user_id', 'viewer'],
      ['isbn', isbn],
    ]);
    expect(bookQuery.limit).toHaveBeenCalledExactlyOnceWith(1);
    expect(getConnectedReaders).not.toHaveBeenCalled();
  });

  it('비로그인 상태에서는 서재를 읽지 않는다', async () => {
    vi.mocked(getVerifiedUser).mockResolvedValue(null);
    const response = await request();
    expect(response.status).toBe(200);
    expect(await response.json()).toBeNull();
    expect(from).not.toHaveBeenCalled();
  });
});

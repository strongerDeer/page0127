import { afterEach, expect, it, vi } from 'vitest';

import { getOfficialReaderShelf } from './getOfficialReaderShelf';
import { getReaderShelf } from './getReaderShelf';

const {
  cacheWrap,
  query,
  rpc,
  rows,
  profile,
  history,
  memberDb,
  memberHistory,
} = vi.hoisted(() => {
  const query = {
    eq: vi.fn().mockReturnThis(),
    not: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    limit: vi.fn(),
    maybeSingle: vi.fn(),
  };
  return {
    cacheWrap: vi.fn(),
    query,
    rpc: vi.fn(),
    rows: vi.fn(),
    profile: vi.fn(),
    history: vi.fn(),
    memberDb: vi.fn(),
    memberHistory: vi.fn(),
  };
});
vi.mock('server-only', () => ({}));
vi.mock('next/cache', () => ({
  unstable_cache: (load: () => Promise<unknown>) => () => cacheWrap(load),
}));
vi.mock('@/shared/config/supabase/server', () => ({ createClient: memberDb }));
vi.mock('@/entities/taste-analysis/api/getPublicTasteHistory', () => ({
  getLibraryTasteHistory: memberHistory,
}));
vi.mock('@/shared/config/supabase/anon', () => ({
  createAnonClient: () => ({
    from: (table: string) => ({
      select: () => {
        query.limit.mockImplementation(rows);
        query.maybeSingle.mockImplementation(profile);
        if (['books', 'profiles'].includes(table)) return query;
        throw new Error('Unexpected table');
      },
    }),
    rpc: (...args: unknown[]) => {
      rpc(...args);
      return { limit: history };
    },
  }),
}));

afterEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
});

const seed = (books: { id: string; title: string; cover_image: string }[]) => {
  profile.mockResolvedValue({ data: { id: 'official-id', is_demo: false } });
  rows.mockResolvedValue({ data: books });
  history.mockResolvedValue({ data: [] });
  cacheWrap.mockImplementation((read: () => Promise<unknown>) => read());
};

it('손님 캐시는 명시적으로 공개된 공식 도서만 익명 권한으로 읽는다', async () => {
  seed([{ id: 'public', title: '공개 책', cover_image: '/public.webp' }]);
  const shelf = await getOfficialReaderShelf();
  expect(query.eq).toHaveBeenCalledWith('username', 'page0127');
  expect(query.eq).toHaveBeenCalledWith('is_public', true);
  expect(rpc).toHaveBeenCalledWith(
    'get_public_taste_history',
    { p_user_id: 'official-id' },
    { get: true }
  );
  expect(memberDb).not.toHaveBeenCalled();
  expect(shelf?.books.map(({ id }) => id)).toEqual(['public']);
});

it('첫 조회 실패와 취향 조회 일부 실패는 새 캐시 결과로 저장할 수 없다', async () => {
  seed([]);
  profile.mockResolvedValueOnce({ error: { message: 'profile-timeout' } });
  await expect(getOfficialReaderShelf()).rejects.toThrow('profile-timeout');
  history.mockResolvedValueOnce({ error: { message: 'taste-timeout' } });
  await expect(getOfficialReaderShelf()).rejects.toThrow('taste-timeout');
});

it('정상적으로 빈 서재와 없어진 공식 계정은 각각 유효한 새 값이다', async () => {
  seed([]);
  await expect(getOfficialReaderShelf()).resolves.toMatchObject({
    books: [],
    result: null,
  });
  profile.mockResolvedValueOnce({ data: null });
  await expect(getOfficialReaderShelf()).resolves.toBeNull();
});

it('정상값이 5분을 넘으면 공식 도서를 숨긴다', async () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2027-01-02T00:00:00Z'));
  seed([
    { id: 'was-public', title: '이전 공개 책', cover_image: '/public.webp' },
  ]);
  let saved: unknown;
  cacheWrap.mockImplementation(
    async (read: () => Promise<unknown>) => (saved ??= await read())
  );
  await expect(getOfficialReaderShelf()).resolves.toMatchObject({
    books: [{ id: 'was-public' }],
  });
  // 렌더를 재사용하는 동안에만 노출 상한을 넘는 경우도 미리 숨긴다.
  await expect(
    getOfficialReaderShelf(Date.now() + 5 * 60 * 1000 + 1)
  ).resolves.toBeNull();
  vi.advanceTimersByTime(5 * 60 * 1000 + 1);
  await expect(getOfficialReaderShelf()).resolves.toBeNull();
});

it('두 회원의 홈 값이 비회원 캐시나 다른 회원 요청에 섞이지 않는다', async () => {
  seed([{ id: 'official', title: '공식 서재', cover_image: '/official.webp' }]);
  const owned = vi.fn((id: string) => ({
    eq: () => ownedRows(id),
    order: () => ownedRows(id),
  }));
  function ownedRows(id: string) {
    const book = { id, title: id, cover_image: '/' + id + '.webp' };
    return {
      is: () => ownedRows(id),
      not: () => ownedRows(id),
      order: () => ownedRows(id),
      limit: async () => ({ data: [book], error: null }),
    };
  }
  memberDb.mockImplementation(async () => ({
    from: () => ({
      select: () => ({ eq: (_column: string, id: string) => owned(id) }),
    }),
  }));
  memberHistory.mockResolvedValue([]);
  await expect(getReaderShelf(null)).resolves.toMatchObject({
    books: [{ id: 'official' }],
  });
  await expect(getReaderShelf('member-a')).resolves.toMatchObject({
    books: [{ id: 'member-a' }],
  });
  await expect(getReaderShelf('member-b')).resolves.toMatchObject({
    books: [{ id: 'member-b' }],
  });
  expect(cacheWrap).toHaveBeenCalledOnce();
  expect(memberHistory.mock.calls).toEqual([['member-a'], ['member-b']]);
});

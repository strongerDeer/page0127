import { beforeEach, expect, it, vi } from 'vitest';

import { getBookDetailContext } from './getBookDetailContext';
const { from, viewer, profile, read, eq } = vi.hoisted(() => ({
  from: vi.fn(),
  viewer: vi.fn(),
  profile: vi.fn(),
  read: vi.fn(),
  eq: vi.fn(),
}));
vi.mock('@/shared/config/supabase/anon', () => ({
  createAnonClient: () => ({ from }),
}));
vi.mock('@/shared/lib/auth/getCurrentUser', () => ({ getCurrentUser: viewer }));
vi.mock('@/entities/profile/api/getProfileByUsername', () => ({
  getProfileByUsername: profile,
}));
const id = '80a21270-ed22-4e3a-a1e9-17f65b361c54';
beforeEach(() => {
  vi.clearAllMocks();
  const query = { select: () => query, eq, maybeSingle: read };
  eq.mockReturnValue(query);
  from.mockReturnValue(query);
  profile.mockResolvedValue({ id: 'owner' });
  viewer.mockResolvedValue(null);
  read.mockResolvedValue({
    data: { id, user_id: 'owner', is_public: true },
    error: null,
  });
});
it('비로그인 방문자는 프로필 대기 중 공개 기록을 읽고 주인이 확인되면 돌려준다', async () => {
  let finish!: (value: { id: string }) => void;
  profile.mockReturnValue(
    new Promise((resolve) => {
      finish = resolve;
    })
  );
  const result = getBookDetailContext('reader', id);
  await vi.waitFor(() => expect(read).toHaveBeenCalledOnce());
  expect(eq).toHaveBeenCalledWith('is_public', true);
  expect(eq).toHaveBeenCalledWith('id', id);
  finish({ id: 'owner' });
  expect((await result)?.guestBook).toMatchObject({ id, personal_memo: null });
});
it('경로가 다른 주인을 가리키거나 공개가 아니면 기록을 노출하지 않는다', async () => {
  profile.mockResolvedValueOnce({ id: 'other' });
  expect(await getBookDetailContext('other', id)).toBeNull();
  read.mockResolvedValueOnce({ data: { user_id: 'owner', is_public: false } });
  expect(await getBookDetailContext('reader', id)).toBeNull();
  profile.mockResolvedValueOnce(null);
  expect(await getBookDetailContext('unknown', id)).toBeNull();
});
it('잘못된 id나 로그인한 사용자에게는 익명 조회를 하지 않는다', async () => {
  expect(await getBookDetailContext('reader', 'not-a-book')).toBeNull();
  viewer.mockResolvedValue({ id: 'owner' });
  expect(await getBookDetailContext('reader', id)).toMatchObject({
    currentUser: { id: 'owner' },
    guestBook: null,
  });
  expect(from).not.toHaveBeenCalled();
});

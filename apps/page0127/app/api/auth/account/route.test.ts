import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  getUser: vi.fn(),
  createAdminClient: vi.fn(),
  deleteUser: vi.fn(),
  profile: vi.fn(),
  insert: vi.fn(),
  after: vi.fn(),
  rpc: vi.fn(),
}));

vi.mock('next/server', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/server')>()),
  after: mocks.after,
}));
vi.mock('@/shared/config/supabase/server', () => ({
  createClient: () => ({ auth: { getUser: mocks.getUser } }),
}));
vi.mock('@/shared/config/supabase/admin', () => ({
  createAdminClient: mocks.createAdminClient,
}));
vi.mock('@/shared/lib/cache/revalidateBookInfoPages', () => ({
  revalidateBookInfoPages: vi.fn(),
}));

vi.mock('@/shared/lib/cache/revalidateOfficialHomeShelf', () => ({
  revalidateOfficialHomeShelf: vi.fn(),
}));

import { DELETE } from './route';

const userId = 'verified-reader-fixture';
const profile = { created_at: '2026-09-29', is_test: false, is_demo: false };
const request = (body?: string) =>
  new Request('http://localhost/api/auth/account', {
    method: 'DELETE',
    headers: { 'content-type': 'application/json' },
    body,
  });

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  vi.spyOn(console, 'error').mockImplementation(() => {});
  mocks.getUser.mockResolvedValue({
    data: { user: { id: userId, app_metadata: { provider: 'kakao' } } },
  });
  mocks.profile.mockResolvedValue({ data: profile });
  mocks.deleteUser.mockResolvedValue({ error: null });
  mocks.insert.mockResolvedValue({ error: null });
  mocks.rpc.mockReturnValue({ abortSignal: async () => ({ error: null }) });
  mocks.createAdminClient.mockReturnValue({
    auth: { admin: { deleteUser: mocks.deleteUser } },
    from: (table: string) => {
      switch (table) {
        case 'profiles':
          return { select: () => ({ eq: () => ({ single: mocks.profile }) }) };
        case 'books':
          return { select: () => ({ eq: async () => ({ count: 12 }) }) };
        case 'account_deletions':
          return { insert: mocks.insert };
        default:
          throw new Error('Unexpected table');
      }
    },
    rpc: mocks.rpc,
  });
});

afterEach(() => vi.restoreAllMocks());

describe('계정 삭제의 선택 사유', () => {
  it('인증된 계정 삭제 성공 후 사유 코드만 보내고 기존 기록에는 합치지 않는다', async () => {
    const response = await DELETE(
      request(
        JSON.stringify({
          reason: 'technical_issues',
          userId: 'untrusted',
          text: 'ignored',
        })
      )
    );
    expect(response.status).toBe(200);
    expect(mocks.deleteUser).toHaveBeenCalledExactlyOnceWith(userId);
    expect(mocks.insert).toHaveBeenCalledExactlyOnceWith({
      book_count: 12,
      signed_up_at: '2026-09-29',
      provider: 'kakao',
    });
    expect(mocks.rpc).not.toHaveBeenCalled();
    expect(mocks.after).toHaveBeenCalledTimes(1);
    await mocks.after.mock.calls[0][0]();
    expect(mocks.rpc).toHaveBeenCalledExactlyOnceWith(
      'increment_account_withdrawal_reason',
      { p_reason: 'technical_issues' }
    );
  });

  it('새 독서 서비스 항목은 예전 기록 서비스 항목과 다른 코드로 집계한다', async () => {
    expect(
      (await DELETE(request('{"reason":"another_reading_service"}'))).status
    ).toBe(200);
    await mocks.after.mock.calls[0][0]();
    expect(mocks.rpc).toHaveBeenCalledExactlyOnceWith(
      'increment_account_withdrawal_reason',
      { p_reason: 'another_reading_service' }
    );
  });

  it.each([
    undefined,
    '{',
    '{}',
    '{"reason":"unlisted"}',
    '{"reason":["other"]}',
    '{"reason":"privacy"}',
    '{"reason":"another_service"}',
  ])(
    '미응답 또는 잘못된 본문(%s)도 탈퇴와 기존 기록을 처리한다',
    async (input) => {
      expect((await DELETE(request(input))).status).toBe(200);
      expect(mocks.deleteUser).toHaveBeenCalledOnce();
      expect(mocks.insert).toHaveBeenCalledOnce();
      expect(mocks.after).not.toHaveBeenCalled();
    }
  );

  it('로그인하지 않았으면 삭제도 집계도 요청하지 않는다', async () => {
    mocks.getUser.mockResolvedValue({ data: { user: null } });
    expect((await DELETE(request('{"reason":"other"}'))).status).toBe(401);
    expect(mocks.createAdminClient).not.toHaveBeenCalled();
    expect(mocks.after).not.toHaveBeenCalled();
  });

  it('계정 삭제가 실패하면 두 종류의 기록을 남기지 않는다', async () => {
    mocks.deleteUser.mockResolvedValue({ error: { code: 'delete_failed' } });
    expect((await DELETE(request('{"reason":"other"}'))).status).toBe(500);
    expect(mocks.insert).not.toHaveBeenCalled();
    expect(mocks.after).not.toHaveBeenCalled();
  });

  it.each(['is_test', 'is_demo'])(
    '%s 계정은 두 집계에서 제외한다',
    async (flag) => {
      mocks.profile.mockResolvedValue({ data: { ...profile, [flag]: true } });
      expect((await DELETE(request('{"reason":"other"}'))).status).toBe(200);
      expect(mocks.insert).not.toHaveBeenCalled();
      expect(mocks.after).not.toHaveBeenCalled();
    }
  );

  it('프로필 조회가 실패하면 기존 흐름을 유지하고 새 사유 집계만 생략한다', async () => {
    mocks.profile.mockResolvedValue({ data: null });
    expect((await DELETE(request('{"reason":"other"}'))).status).toBe(200);
    expect(mocks.insert).toHaveBeenCalledOnce();
    expect(mocks.after).not.toHaveBeenCalled();
  });

  it('사유 집계 실패가 계정 삭제 결과에 영향을 주거나 입력을 로그에 남기지 않는다', async () => {
    mocks.rpc.mockImplementation(() => {
      throw new Error('must stay private');
    });
    expect(
      (await DELETE(request('{"reason":"technical_issues"}'))).status
    ).toBe(200);
    await expect(mocks.after.mock.calls[0][0]()).resolves.toBeUndefined();
    expect(console.warn).toHaveBeenCalledExactlyOnceWith('탈퇴 사유 집계 실패');
  });
});

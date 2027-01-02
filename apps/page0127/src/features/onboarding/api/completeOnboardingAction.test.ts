import { beforeEach, expect, it, vi } from 'vitest';

import {
  AUTH_ENTRY_COOKIE,
  encodePendingAuthEntry,
} from '@/shared/lib/attribution/authEntry';

import { completeOnboardingAction } from './completeOnboardingAction';

const mocks = vi.hoisted(() => {
  const chain = {
    update: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    is: vi.fn().mockReturnThis(),
    select: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn(),
  };
  return {
    chain,
    after: vi.fn<(job: () => void) => void>(),
    record: vi.fn(),
    rpc: vi.fn(),
    getCookie: vi.fn(),
    deleteCookie: vi.fn(),
    setCookie: vi.fn(),
  };
});

vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('next/server', () => ({ after: mocks.after }));
vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: mocks.getCookie,
    delete: mocks.deleteCookie,
    set: mocks.setCookie,
  }),
}));
vi.mock('next/navigation', () => ({
  redirect: (path: string) => {
    throw new Error(`redirect to ${path}`);
  },
}));
vi.mock('@/shared/config/supabase/admin', () => ({
  createAdminClient: () => ({ from: () => mocks.chain, rpc: mocks.rpc }),
}));
vi.mock('@/shared/config/supabase/server', () => ({
  createClient: async () => ({
    auth: {
      getUser: async () => ({
        data: { user: { id: 'member-a', app_metadata: { provider: 'kakao' } } },
      }),
    },
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({
            data: { username: 'before', onboarded_at: null },
            error: null,
          }),
        }),
      }),
    }),
  }),
}));
vi.mock('@/shared/lib/attribution/recordAuthEntry', () => ({
  recordAuthEntry: mocks.record,
}));

const entry = { source: 'sentence_join', pagePath: '/sentence' } as const;

const complete = () => {
  const form = new FormData();
  form.set('agreement', 'on');
  form.set('username', 'reader');
  form.set('nickname', '독자');
  form.set('next', '/sentence');
  return completeOnboardingAction({ status: 'idle', message: '' }, form);
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.chain.maybeSingle.mockResolvedValue({
    data: { id: 'member-a' },
    error: null,
  });
  mocks.getCookie.mockReturnValue({
    value: encodePendingAuthEntry('member-a', entry),
  });
});

it('온보딩을 저장한 경우에만 해당 페이지의 가입 완료를 한 번 예약하고 출처 쿠키를 지운다', async () => {
  await expect(complete()).rejects.toThrow(
    'redirect to /sentence?welcome=kakao'
  );
  expect(mocks.setCookie).toHaveBeenCalledExactlyOnceWith(
    'p27_signup_arrival',
    'kakao',
    expect.objectContaining({ maxAge: 180, path: '/' })
  );
  expect(mocks.chain.is).toHaveBeenCalledWith('onboarded_at', null);
  expect(mocks.getCookie).toHaveBeenCalledWith(AUTH_ENTRY_COOKIE);
  expect(mocks.deleteCookie).toHaveBeenCalledWith(AUTH_ENTRY_COOKIE);
  await mocks.after.mock.calls[0]?.[0]();
  expect(mocks.record).toHaveBeenCalledExactlyOnceWith(
    'member-a',
    entry,
    'signup_completed'
  );
});

it('다른 요청이 이미 온보딩을 마친 경우 새 가입 완료를 기록하지 않는다', async () => {
  mocks.chain.maybeSingle.mockResolvedValueOnce({ data: null, error: null });
  await expect(complete()).resolves.toMatchObject({ status: 'error' });
  expect(mocks.after).not.toHaveBeenCalled();
  expect(mocks.setCookie).not.toHaveBeenCalled();
});

it('공용 브라우저의 다른 계정 출처를 지우고 그 계정으로 집계하지 않는다', async () => {
  mocks.getCookie.mockReturnValueOnce({
    value: encodePendingAuthEntry('member-b', entry),
  });
  await expect(complete()).rejects.toThrow(
    'redirect to /sentence?welcome=kakao'
  );
  expect(mocks.deleteCookie).toHaveBeenCalledWith(AUTH_ENTRY_COOKIE);
  expect(mocks.after).not.toHaveBeenCalled();
});

it('비회원 빙고 참여 후 실제 첫 가입 완료일 때만 브라우저 해시로 전환을 집계한다', async () => {
  mocks.getCookie.mockImplementation((key: string) =>
    key === 'p27_bingo'
      ? { value: '10000000-0000-4000-8000-000000000001' }
      : undefined
  );
  mocks.rpc.mockResolvedValue({ error: null });
  await expect(complete()).rejects.toThrow('redirect');
  expect(mocks.after).toHaveBeenCalledTimes(1);
  await mocks.after.mock.calls[0][0]();
  expect(mocks.rpc).toHaveBeenCalledExactlyOnceWith('convert_bingo_guest', {
    p_visitor: expect.stringMatching(/^[0-9a-f]{64}$/),
  });
  mocks.chain.maybeSingle.mockResolvedValueOnce({ data: null, error: null });
  await complete();
  expect(mocks.after).toHaveBeenCalledTimes(1);
});

import { NextRequest } from 'next/server';

import { beforeEach, expect, it, vi } from 'vitest';

import {
  AUTH_ENTRY_COOKIE,
  AUTH_ENTRY_PARAM,
  readPendingAuthEntry,
} from '@/shared/lib/attribution/authEntry';

import { GET } from './route';

const mocks = vi.hoisted(() => ({
  after: vi.fn<(job: () => void) => void>(),
  exchange: vi.fn(),
  profile: vi.fn(),
  record: vi.fn(),
}));

vi.mock('next/server', async (original) => ({
  ...(await original<typeof import('next/server')>()),
  after: mocks.after,
}));
vi.mock('@/shared/config/supabase/server', () => ({
  createClient: async () => ({
    auth: { exchangeCodeForSession: mocks.exchange },
  }),
}));
vi.mock('@/entities/profile/api/getProfile', () => ({
  ensureProfile: mocks.profile,
}));
vi.mock('@/shared/lib/attribution/recordSignupAttribution', () => ({
  recordSignupAttribution: async () => true,
}));
vi.mock('@/shared/lib/attribution/recordAuthEntry', () => ({
  recordAuthEntry: mocks.record,
}));

const request = (params: Record<string, string> = {}) =>
  new NextRequest(
    `https://page0127.com/auth/callback?${new URLSearchParams({
      code: 'provider-code',
      next: '/typing/little-prince',
      [AUTH_ENTRY_PARAM]: 'typing_progress_login',
      ...params,
    })}`
  );

beforeEach(() => {
  vi.resetAllMocks();
  mocks.exchange.mockResolvedValue({
    data: { user: { id: 'member-a', email: null, app_metadata: {} } },
    error: null,
  });
  mocks.profile.mockResolvedValue({
    username: 'reader',
    onboarded_at: '2026-10-01',
  });
});

it('기존 회원의 성공한 OAuth만 유도 페이지의 로그인 완료로 기록한다', async () => {
  const response = await GET(request());
  expect(response.headers.get('location')).toBe(
    'https://page0127.com/typing/little-prince'
  );
  expect(mocks.record).not.toHaveBeenCalled();
  await mocks.after.mock.calls[0]?.[0]();
  expect(mocks.record).toHaveBeenCalledExactlyOnceWith(
    'member-a',
    { source: 'typing_progress_login', pagePath: '/typing/little-prince' },
    'existing_login'
  );
});

it('온보딩이 남았으면 가입 건수를 세지 않고 현재 사용자에게만 출처를 전달한다', async () => {
  mocks.profile.mockResolvedValueOnce({
    username: 'reader',
    onboarded_at: null,
  });
  const response = await GET(request());
  expect(response.headers.get('location')).toBe(
    'https://page0127.com/onboarding?next=%2Ftyping%2Flittle-prince'
  );
  const pending = response.cookies.get(AUTH_ENTRY_COOKIE);
  expect(pending?.httpOnly).toBe(true);
  expect(readPendingAuthEntry(pending?.value, 'member-a')?.pagePath).toBe(
    '/typing/little-prince'
  );
  expect(readPendingAuthEntry(pending?.value, 'member-b')).toBeNull();
  expect(mocks.after).not.toHaveBeenCalled();
});

it('인증 실패는 집계하지 않고 재시도에 유도 위치를 전달한다', async () => {
  mocks.exchange.mockResolvedValueOnce({
    data: { user: null },
    error: { message: 'failed' },
  });
  const response = await GET(request());
  const retry = new URL(response.headers.get('location')!);
  expect(retry.pathname).toBe('/auth/auth-code-error');
  expect(retry.searchParams.get(AUTH_ENTRY_PARAM)).toBe(
    'typing_progress_login'
  );
  expect(retry.searchParams.get('next')).toBe('/typing/little-prince');
  expect(response.cookies.has(AUTH_ENTRY_COOKIE)).toBe(false);
  expect(mocks.after).not.toHaveBeenCalled();
});

it('인증됐어도 계측 대상이 아닌 경로는 기록하지 않는다', async () => {
  const response = await GET(request({ next: '/books/add' }));
  expect(response.headers.get('location')).toBe(
    'https://page0127.com/books/add'
  );
  expect(mocks.after).not.toHaveBeenCalled();
});

import { NextRequest } from 'next/server';

import { beforeEach, expect, it, vi } from 'vitest';

import { LOGIN_OUTCOME } from '@/shared/lib/analytics/loginOutcome';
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

it('도서 기록 인증 성공과 취소를 구별하고 재시도에도 책을 유지한다', async () => {
  const next = '/books/add?isbn=1234&title=Alice+%26+Bob';
  const success = await GET(request({ next }));
  expect(success.headers.get('location')).toBe('https://page0127.com' + next);
  expect(success.cookies.get(LOGIN_OUTCOME)?.value).toBe('login_success');
  const cancel = await GET(request({ code: '', next, error: 'access_denied' }));
  expect(cancel.cookies.get(LOGIN_OUTCOME)?.value).toBe('login_cancelled');
  expect(
    new URL(cancel.headers.get('location')!).searchParams.get('next')
  ).toBe(next);
});
it('연결 오류는 로그인 실패에 포함하지 않고 외부 주소는 재시도에 붙이지 않는다', async () => {
  const link = await GET(request({ code: '', next: '/settings?linked=kakao' }));
  expect(link.cookies.has(LOGIN_OUTCOME)).toBe(false);
  const bad = await GET(
    request({ code: '', next: '//example.com/books/add?isbn=123' })
  );
  expect(bad.cookies.get(LOGIN_OUTCOME)?.value).toBe('login_failed');
  expect(new URL(bad.headers.get('location')!).searchParams.has('next')).toBe(
    false
  );
});

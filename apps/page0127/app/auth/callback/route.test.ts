import { NextRequest } from 'next/server';

import { beforeEach, expect, it, vi } from 'vitest';

import {
  LOGIN_ATTEMPT_PARAM,
  LOGIN_OUTCOME,
  LOGIN_RETURN_KEY,
  LOGIN_RETURNED,
  loginOutcomeCookie,
} from '@/shared/lib/analytics/loginOutcome';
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
  expect(success.cookies.get(LOGIN_OUTCOME)?.value).toBe('login_existing');
  const cancel = await GET(
    request({
      code: '',
      next,
      error: 'access_denied',
      error_description: 'User denied access',
    })
  );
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
  expect(bad.cookies.has(LOGIN_OUTCOME)).toBe(false);
  expect(new URL(bad.headers.get('location')!).searchParams.has('next')).toBe(
    false
  );
});

const attempt = '837ef279-aea4-4323-8f66-d2829cb93942';

it.each([
  [{ error: 'access_denied' }, 'login_outcome_unknown'],
  [
    { error: 'access_denied', error_description: 'Not allowed under age 14' },
    'login_outcome_unknown',
  ],
  [
    { error: 'access_denied', error_description: 'User denied access' },
    'login_cancelled',
  ],
  [{ error: 'invalid_request' }, 'login_outcome_unknown'],
  [{ error: 'invalid_scope' }, 'login_failed'],
  [
    { error: 'access_denied', error_code: 'flow_state_expired' },
    'login_failed',
  ],
  [
    { error: 'server_error', error_description: 'private-error-details' },
    'login_failed',
  ],
] as const)(
  '응답 %j의 고정 분류만 해당 시도에 전달한다',
  async (params, outcome) => {
    const response = await GET(
      request({ ...params, code: '', [LOGIN_ATTEMPT_PARAM]: attempt })
    );
    expect(response.cookies.get(loginOutcomeCookie(attempt))?.value).toBe(
      outcome
    );
    expect(response.cookies.has(LOGIN_OUTCOME)).toBe(false);
    expect(response.cookies.get(LOGIN_RETURN_KEY)?.value).toBe(attempt);
    const redirect = response.headers.get('location')!;
    const url = new URL(redirect);
    expect(url.searchParams.has(LOGIN_ATTEMPT_PARAM)).toBe(false);
    expect(url.searchParams.has('error_description')).toBe(false);
    expect(redirect.endsWith('#')).toBe(true);
  }
);

it('콜백 재요청이 아직 소비되지 않은 성공을 실패로 덮어쓰지 않는다', async () => {
  const original = request({ [LOGIN_ATTEMPT_PARAM]: attempt });
  const outcome = loginOutcomeCookie(attempt);
  expect((await GET(original)).cookies.get(outcome)?.value).toBe(
    'login_existing'
  );

  const replay = new NextRequest(original.url, {
    headers: { cookie: outcome + '=login_success' },
  });
  mocks.exchange.mockResolvedValueOnce({
    data: { user: null },
    error: { message: 'invalid code' },
  });
  expect((await GET(replay)).cookies.has(outcome)).toBe(false);
});

it('정지 안내는 그대로 보내고 기술 오류나 취소에는 포함하지 않는다', async () => {
  const response = await GET(
    request({ code: '', error: 'access_denied', error_code: 'user_banned' })
  );
  expect(new URL(response.headers.get('location')!).pathname).toBe(
    '/auth/suspended'
  );
  expect(response.cookies.get(LOGIN_OUTCOME)?.value).toBe(
    'login_outcome_unknown'
  );
});

it('중단 추정 뒤 도착한 콜백은 실제 결과를 전달한다', async () => {
  const original = request({ [LOGIN_ATTEMPT_PARAM]: attempt });
  const outcome = loginOutcomeCookie(attempt);
  const resumed = new NextRequest(original.url, {
    headers: { cookie: outcome + '=' + LOGIN_RETURNED },
  });
  expect((await GET(resumed)).cookies.get(outcome)?.value).toBe(
    'login_existing'
  );
});

it('도서 상세는 인증 성공·온보딩·취소·교환 실패에서 같은 책을 유지한다', async () => {
  const next = '/books/info/12345678-1234-1234-1234-123456789012';
  const params = { next, [AUTH_ENTRY_PARAM]: '' };
  const success = await GET(request(params));
  expect(success.headers.get('location')).toBe('https://page0127.com' + next);
  expect(success.cookies.get(LOGIN_OUTCOME)?.value).toBe('login_existing');
  mocks.profile.mockResolvedValueOnce({
    username: 'reader',
    onboarded_at: null,
  });
  const signup = await GET(request(params));
  expect(signup.cookies.get(LOGIN_OUTCOME)?.value).toBe('login_signup_pending');
  expect(signup.headers.get('location')).toBe(
    'https://page0127.com/onboarding?next=' + encodeURIComponent(next)
  );
  const cancel = await GET(
    request({
      ...params,
      code: '',
      error: 'access_denied',
      error_description: 'User denied access',
    })
  );
  mocks.exchange.mockResolvedValueOnce({
    data: { user: null },
    error: { message: 'failed' },
  });
  const failure = await GET(request(params));
  expect(cancel.cookies.get(LOGIN_OUTCOME)?.value).toBe('login_cancelled');
  expect(failure.cookies.get(LOGIN_OUTCOME)?.value).toBe('login_failed');
  for (const response of [cancel, failure]) {
    const retry = new URL(response.headers.get('location')!);
    expect(retry.pathname).toBe('/auth/auth-code-error');
    expect(retry.searchParams.get('next')).toBe(next);
  }
});

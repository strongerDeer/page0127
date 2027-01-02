import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import {
  LOGIN_ATTEMPT_MAX_AGE,
  LOGIN_OUTCOME,
  LOGIN_RETURN_KEY,
  loginOutcomeCookie,
  markLoginHandoff,
  readLoginObservation,
} from './loginOutcome';

function takeLoginObservation(historyReturn: boolean) {
  const result = readLoginObservation(historyReturn);
  return result?.claim() ? result.observation : null;
}

const kakao = '837ef279-aea4-4323-8f66-d2829cb93942';
const google = 'd79913af-cc80-4d01-bb83-88451e347297';
const cookies = new Map<string, string>();
const storage = new Map<string, string>();

beforeEach(() => {
  cookies.clear();
  storage.clear();
  vi.stubGlobal('sessionStorage', {
    setItem: (key: string, value: string) => storage.set(key, value),
    getItem: (key: string) => storage.get(key) ?? null,
    removeItem: (key: string) => storage.delete(key),
  });
  vi.stubGlobal('location', { protocol: 'https:' });
  vi.stubGlobal('document', {
    get cookie() {
      return [...cookies].map(([key, value]) => key + '=' + value).join('; ');
    },
    set cookie(header: string) {
      const [name, value] = header.split(';')[0].split('=');
      if (header.includes('Max-Age=0')) cookies.delete(name);
      else cookies.set(name, value);
    },
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it('외부 이동 표시가 없으면 뒤로 돌아와도 결과를 만들지 않는다', () => {
  expect(takeLoginObservation(true)).toBeNull();
});

it('결과 없이 뒤로 돌아오면 한 번만 중단을 추정한다', () => {
  markLoginHandoff(kakao, 'kakao');
  expect(takeLoginObservation(true)).toEqual({
    event: 'login_interrupted',
    method: 'kakao',
  });
  expect(takeLoginObservation(true)).toBeNull();
  expect(takeLoginObservation(false)).toBeNull();
});

it('뒤로 갔다가 앞으로 가서 인증을 마치면 실제 결과도 남긴다', () => {
  markLoginHandoff(kakao, 'kakao');
  expect(takeLoginObservation(true)?.event).toBe('login_interrupted');
  cookies.set(loginOutcomeCookie(kakao), 'login_success');
  expect(takeLoginObservation(false)).toEqual({
    event: 'login_success',
    method: 'kakao',
  });
  expect(takeLoginObservation(true)).toBeNull();
});

it('새로고침·일반 진입을 중단으로 보거나 나중의 뒤로가기에 붙이지 않는다', () => {
  markLoginHandoff(kakao, 'kakao');
  expect(takeLoginObservation(false)).toBeNull();
  expect(takeLoginObservation(true)).toBeNull();
});

it('성공 뒤 BFCache의 이전 저장값이 보여도 중단으로 세지 않는다', () => {
  markLoginHandoff(kakao, 'kakao');
  const beforeCallback = [...storage];
  cookies.set(loginOutcomeCookie(kakao), 'login_success');
  expect(takeLoginObservation(true)).toEqual({
    event: 'login_success',
    method: 'kakao',
  });
  for (const [key, value] of beforeCallback) storage.set(key, value);
  expect(takeLoginObservation(true)).toBeNull();
  expect(storage.size).toBe(0);
});

it('결과 쿠키 없이 복귀해도 세션 흔적이 있으면 중단으로 세지 않는다', () => {
  markLoginHandoff(kakao, 'kakao');
  cookies.set('sb-test-auth-token.0', 'auth-session');
  expect(takeLoginObservation(true)).toBeNull();
});

it('재시도는 다른 시도 결과를 가져오지 않는다', () => {
  markLoginHandoff(kakao, 'kakao');
  cookies.set(loginOutcomeCookie(kakao), 'login_cancelled');
  markLoginHandoff(google, 'google');
  cookies.set(loginOutcomeCookie(google), 'login_success');
  expect(takeLoginObservation(false)).toEqual({
    event: 'login_success',
    method: 'google',
  });
  expect(takeLoginObservation(true)).toBeNull();
});

it('오래된 시도는 뒤로 돌아와도 중단으로 세지 않는다', () => {
  vi.useFakeTimers();
  markLoginHandoff(kakao, 'kakao');
  vi.advanceTimersByTime(LOGIN_ATTEMPT_MAX_AGE * 1000 + 1);
  expect(takeLoginObservation(true)).toBeNull();
});

it('배포 전에 시작한 시도의 기존 쿠키도 한 번만 읽는다', () => {
  cookies.set(LOGIN_OUTCOME, 'login_success');
  expect(takeLoginObservation(false)?.event).toBe('login_success');
  expect(takeLoginObservation(false)).toBeNull();
});

it.each(['login_existing', 'login_signup_pending'] as const)(
  '시작 탭 저장소가 없어도 콜백이 지정한 %s만 한 번 복구한다',
  (destination) => {
    cookies.set(LOGIN_RETURN_KEY, kakao);
    cookies.set(loginOutcomeCookie(google), 'login_cancelled');
    cookies.set(loginOutcomeCookie(kakao), destination);
    expect(takeLoginObservation(false)).toEqual({
      event: 'login_success',
      destination,
    });
    expect(takeLoginObservation(false)).toBeNull();
    expect(cookies.has(LOGIN_RETURN_KEY)).toBe(false);
  }
);

it('다른 탭의 복귀 키가 있어도 내 시도가 우선이다', () => {
  markLoginHandoff(google, 'google');
  cookies.set(LOGIN_RETURN_KEY, kakao);
  cookies.set(loginOutcomeCookie(kakao), 'login_existing');
  expect(takeLoginObservation(false)).toBeNull();
  cookies.set(loginOutcomeCookie(google), 'login_cancelled');
  expect(takeLoginObservation(false)).toEqual({
    event: 'login_cancelled',
    method: 'google',
  });
});

it('판정 지연 중 새로고침하면 결과를 복구하고 두 곳에서 동시에 읽어도 한 번만 소비한다', () => {
  markLoginHandoff(kakao, 'kakao');
  cookies.set(loginOutcomeCookie(kakao), 'login_signup_pending');
  const pending = readLoginObservation(false)!;
  const refreshed = readLoginObservation(false)!;
  expect(refreshed.claim()).toBe(true);
  expect(pending.claim()).toBe(false);
  expect(readLoginObservation(false)).toBeNull();
});

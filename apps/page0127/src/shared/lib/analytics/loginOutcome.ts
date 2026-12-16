import { hasAuthCookie } from '../auth/hasAuthCookie';

export const LOGIN_OUTCOME = 'p27_login_outcome';
export const LOGIN_ATTEMPT_PARAM = 'login_attempt';
export const LOGIN_ATTEMPT_MAX_AGE = 15 * 60;
export const LOGIN_RETURNED = 'returned';
const LOGIN_REPORTED = 'reported';
const PENDING_ATTEMPT = 'p27_pending_login';
const ATTEMPT_PATTERN = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;

export type LoginMethod = 'google' | 'kakao';
export type LoginOutcome =
  | 'login_success'
  | 'login_failed'
  | 'login_cancelled'
  | 'login_outcome_unknown';

export const loginOutcomeCookie = (attempt: string | null) =>
  attempt && ATTEMPT_PATTERN.test(attempt)
    ? `${LOGIN_OUTCOME}_${attempt}`
    : LOGIN_OUTCOME;

export const markLoginHandoff = (id: string, method: LoginMethod) => {
  try {
    sessionStorage.setItem(PENDING_ATTEMPT, `${id}:${method}:${Date.now()}`);
  } catch {
    // 저장소를 사용할 수 없어도 로그인은 계속한다.
  }
};

export const clearLoginHandoff = () => {
  try {
    sessionStorage.removeItem(PENDING_ATTEMPT);
  } catch {
    // 브라우저 저장소가 제한된 환경.
  }
};

const readLoginHandoff = () => {
  try {
    const value = sessionStorage.getItem(PENDING_ATTEMPT);
    if (!value) return null;
    const [id, method, stamp] = value.split(':');
    const elapsed = Date.now() - Number(stamp);
    if (
      ATTEMPT_PATTERN.test(id) &&
      (method === 'google' || method === 'kakao') &&
      elapsed >= 0 &&
      elapsed <= LOGIN_ATTEMPT_MAX_AGE * 1000
    ) {
      return { id, method } as const;
    }
    clearLoginHandoff();
    return null;
  } catch {
    return null;
  }
};

const isLoginOutcome = (value: string | undefined): value is LoginOutcome =>
  value === 'login_success' ||
  value === 'login_failed' ||
  value === 'login_cancelled' ||
  value === 'login_outcome_unknown';

// BFCache에 보존된 문서는 sessionStorage의 이전 값을 읽을 수 있다.
const setObservationCookie = (name: string, value: string) => {
  const secure = location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${name}=${value}; Path=/; Max-Age=${LOGIN_ATTEMPT_MAX_AGE}; SameSite=Lax${secure}`;
};

type LoginObservation = {
  event: LoginOutcome | 'login_interrupted';
  method?: LoginMethod;
};

export const takeLoginObservation = (
  historyReturn: boolean
): LoginObservation | null => {
  const attempt = readLoginHandoff();
  const cookie = loginOutcomeCookie(attempt?.id ?? null);
  try {
    const cookies = document.cookie.split(';').map((item) => item.trim());
    const outcome = cookies
      .find((item) => item.startsWith(cookie + '='))
      ?.slice(cookie.length + 1);
    if (outcome === LOGIN_REPORTED) {
      clearLoginHandoff();
      return null;
    }
    if (isLoginOutcome(outcome)) {
      if (attempt) {
        setObservationCookie(cookie, LOGIN_REPORTED);
        clearLoginHandoff();
      } else {
        document.cookie = cookie + '=; Path=/; Max-Age=0; SameSite=Lax';
      }
      return { event: outcome, method: attempt?.method };
    }

    if (attempt && outcome === undefined) {
      // 첫 복귀에서만 중단을 추정한다. 이후 인증을 마치면 콜백이 이 값을
      // 실제 결과로 바꾼다.
      setObservationCookie(cookie, LOGIN_RETURNED);
      const authCookie = hasAuthCookie(
        cookies.map((item) => item.split('=')[0])
      );
      if (historyReturn && !authCookie) {
        return { event: 'login_interrupted', method: attempt.method };
      }
    }
  } catch {
    return null;
  }
  return null;
};

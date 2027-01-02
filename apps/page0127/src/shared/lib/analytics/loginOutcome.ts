import { hasAuthCookie } from '../auth/hasAuthCookie';

export const LOGIN_OUTCOME = 'p27_login_outcome';
// 쿠키에는 시도별 결과만 남기고 일회성 키는 통계에 전송하지 않는다.
export const LOGIN_RETURN_KEY = 'p27_login_return_key';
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

export type LoginDestination = 'login_existing' | 'login_signup_pending';

type LoginObservation = {
  destination?: LoginDestination;
  event: LoginOutcome | 'login_interrupted';
  method?: LoginMethod;
};

// 회원 판정이 늦게 끝나더라도 그 사이 다른 탭에서 처리한 결과는 다시 보내지 않는다.
export const readLoginObservation = (
  historyReturn: boolean
): { observation: LoginObservation; claim: () => boolean } | null => {
  const attempt = readLoginHandoff();
  try {
    const cookies = document.cookie.split(';').map((item) => item.trim());
    const read = (name: string) =>
      cookies
        .find((item) => item.startsWith(name + '='))
        ?.slice(name.length + 1);
    // 새 탭·저장소 차단 시 콜백이 직접 지정한 결과만 복구한다.
    // 이 탭에서 재시도 중이면 다른 탭의 결과나 공급자를 섞지 않는다.
    const returned = read(LOGIN_RETURN_KEY);
    const id =
      attempt?.id ??
      (returned && ATTEMPT_PATTERN.test(returned) ? returned : null);
    const cookie = loginOutcomeCookie(id);
    const raw = read(cookie);
    const destination =
      raw === 'login_existing' || raw === 'login_signup_pending'
        ? raw
        : undefined;
    const outcome = destination ? 'login_success' : raw;
    if (outcome === LOGIN_REPORTED) {
      clearLoginHandoff();
      return null;
    }
    if (isLoginOutcome(outcome)) {
      return {
        observation: { event: outcome, method: attempt?.method, destination },
        claim: () => {
          try {
            const current = document.cookie
              .split(';')
              .map((item) => item.trim());
            if (!current.includes(cookie + '=' + raw)) return false;
            if (id) {
              setObservationCookie(cookie, LOGIN_REPORTED);
              if (current.includes(LOGIN_RETURN_KEY + '=' + id))
                document.cookie =
                  LOGIN_RETURN_KEY + '=; Path=/; Max-Age=0; SameSite=Lax';
              if (readLoginHandoff()?.id === id) clearLoginHandoff();
            } else {
              document.cookie = cookie + '=; Path=/; Max-Age=0; SameSite=Lax';
            }
            return true;
          } catch {
            return false;
          }
        },
      };
    }

    if (attempt && outcome === undefined) {
      // 첫 복귀에서만 중단을 추정한다. 이후 인증을 마치면 콜백이 이 값을
      // 실제 결과로 바꾼다.
      setObservationCookie(cookie, LOGIN_RETURNED);
      const authCookie = hasAuthCookie(
        cookies.map((item) => item.split('=')[0])
      );
      if (historyReturn && !authCookie) {
        return {
          observation: { event: 'login_interrupted', method: attempt.method },
          claim: () => true,
        };
      }
    }
  } catch {
    return null;
  }
  return null;
};

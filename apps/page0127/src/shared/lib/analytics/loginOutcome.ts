// OAuth 리디렉션을 넘어갈 때 한 번만 쓰는 계측 표시. 세션이나 사용자 정보는 담지 않는다.
export const LOGIN_OUTCOME = 'p27_login_outcome';
export type LoginOutcome = 'login_success' | 'login_failed' | 'login_cancelled';

export const takeLoginOutcome = (): LoginOutcome | null => {
  try {
    const value = document.cookie
      .split(';')
      .map((item) => item.trim())
      .find((item) => item.startsWith(LOGIN_OUTCOME + '='))
      ?.slice(LOGIN_OUTCOME.length + 1);
    if (!value) return null;
    document.cookie = LOGIN_OUTCOME + '=; Path=/; Max-Age=0; SameSite=Lax';
    return value === 'login_success' ||
      value === 'login_failed' ||
      value === 'login_cancelled'
      ? value
      : null;
  } catch {
    return null;
  }
};

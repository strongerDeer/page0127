/** Supabase 세션 쿠키는 길이에 따라 .0, .1 등으로 나뉠 수 있다. */
export const hasAuthCookie = (cookieNames: string[]): boolean =>
  cookieNames.some((name) => /^sb-.+-auth-token(\.\d+)?$/.test(name));

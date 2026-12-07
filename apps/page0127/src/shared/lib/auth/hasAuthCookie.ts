/** Supabase 세션 쿠키는 길이에 따라 .0, .1 등으로 나뉠 수 있다. */
export const AUTH_COOKIE_NAME_PATTERN = /^sb-.+-auth-token(\.\d+)?$/;

export const hasAuthCookie = (cookieNames: string[]): boolean =>
  cookieNames.some((name) => AUTH_COOKIE_NAME_PATTERN.test(name));

/**
 * 첫 페인트 전에 <html data-auth="1"> 을 붙이는 인라인 스크립트(app/layout.tsx head).
 *
 * 왜: 책 정보처럼 CDN 캐시(ISR) 페이지는 서버가 로그인 여부를 모른다. 손님 전용 블록을
 * 하이드레이션 뒤에 끼우면 아래 내용이 밀리고(CLS), 손님 모양을 먼저 그린 뒤 로그인이면 접으면
 * 로그인 사용자 화면이 당겨진다. 다크 모드 깜빡임을 막는 방식처럼, 그리기 전에 쿠키만 보고
 * 표시를 달아 두면 CSS(globals.css 의 [data-guest-only])가 첫 페인트부터 맞는 모양을 고른다.
 *
 * 쿠키가 있어도 세션이 만료됐을 수 있다 → /api/auth/me 가 null 이면 CurrentUserProvider 가
 * 표시를 지운다(그 드문 경우만 손님 블록이 늦게 나타난다).
 */
export const AUTH_HINT_SCRIPT = `(function(){try{var c=document.cookie.split(';');for(var i=0;i<c.length;i++){var n=c[i].trim().split('=')[0];if(${AUTH_COOKIE_NAME_PATTERN.toString()}.test(n)){document.documentElement.setAttribute('data-auth','1');return;}}}catch(e){}})();`;

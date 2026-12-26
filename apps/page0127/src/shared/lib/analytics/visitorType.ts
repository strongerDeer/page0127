import { isAnalyticsOrigin } from './analyticsOrigin';

/**
 * GA 사용자 속성 visitor_type — 이 브라우저가 지금 회원(로그인)인지 손님인지.
 *
 * 왜: 어드민 DAU 는 우리 DB(user_daily_visits)라 로그인 회원만 센다. GA·Clarity 는 브라우저마다
 * 세서 블로그만 읽고 가는 손님까지 들어간다(2026-12-24 HJ "DAU 는 왜 낮지"). GA 가 회원·손님을
 * 직접 나누게 하려면 이벤트 파라미터가 아니라 **사용자 속성**으로 달아야 한다 — page_view 를 포함한
 * 모든 이벤트와 activeUsers 에 붙는다.
 *
 * 다는 곳은 두 군데다.
 * - ga-init(GoogleAnalytics): 첫 page_view 전에 로그인 쿠키만 보고 단다(AUTH_HINT_SCRIPT 와 같은 방식).
 * - CurrentUserProvider: 로그인 확인(/api/auth/me) 결과로 고쳐 단다 — 쿠키는 있는데 세션이 만료된 경우.
 *
 * GA 에서 보려면 관리 > 맞춤 정의에 사용자 범위 측정기준 visitor_type 을 등록해야 한다(등록한 날부터 쌓인다).
 */
export const VISITOR_TYPE_PROPERTY = 'visitor_type';

export type VisitorType = 'member' | 'guest';

export const setGaVisitorType = (isMember: boolean): void => {
  if (typeof window === 'undefined' || !isAnalyticsOrigin()) return;
  const value: VisitorType = isMember ? 'member' : 'guest';
  window.gtag?.('set', 'user_properties', { [VISITOR_TYPE_PROPERTY]: value });
};

import { isNonProductionEnv } from './GoogleAnalytics';
import { NaverPageviewTracker } from './NaverPageviewTracker';

/**
 * 네이버 애널리틱스 로더 — 네이버 검색으로 들어온 사람(검색어·유입)을 네이버 쪽 리포트로 본다.
 * 네이버 검색 유입(검색어 등)은 네이버 자체 리포트가 더 자세해서, 국내 검색 유입은 이쪽에서 본다.
 *
 * GoogleAnalytics·MicrosoftClarity 와 같은 규칙을 따른다.
 * - 사이트 ID(NEXT_PUBLIC_NAVER_WA_ID)가 있을 때만, 운영에서만 넣는다.
 *   → ID 를 Vercel 환경변수에 넣는 순간이 "수집 시작" 스위치다(코드 배포와 분리).
 * - lazyOnload: 페이지가 다 뜨고 브라우저가 한가해진 뒤에 붙인다. 첫 화면(LCP)·
 *   하이드레이션과 겹치지 않게 하려는 것 — Clarity 를 afterInteractive 로 붙였을 때
 *   모바일 TBT 가 33~84ms 늘었던 경험(2026-11-23)이 있어 처음부터 lazyOnload 로 둔다.
 *   대가: 몇 초 만에 나가는 아주 짧은 방문은 안 잡힐 수 있다.
 * - 관리자 기기·자동화·측정 도구는 전송만 끈다(naverWcs.ts).
 *
 * CSP: next.config.ts 에 script-src wcs.pstatic.net, connect-src·img-src wcs.naver.com 이
 * 열려 있어야 한다. wcslog.js 가 덧붙이는 광고 식별 동기화 스크립트
 * (ssl.pstatic.net/melona/…/synchronizer.js, 약 46KB + 숨은 iframe)는 일부러 열지 않는다.
 * 방문 집계에는 필요 없고, "광고용 쿠키를 쓰지 않는다"는 처리방침과도 맞지 않아서다.
 * 막힌 채로 붙으면 콘솔에 CSP 차단이 찍혀서, 아예 붙지 않게 blockNaverAdSync(naverWcs.ts)로
 * wcslog.js 실행 동안만 걸러 낸다(2026-11-30).
 */
export const NaverAnalytics = () => {
  const waId = process.env.NEXT_PUBLIC_NAVER_WA_ID;

  if (!waId || isNonProductionEnv(process.env)) return null;

  return <NaverPageviewTracker waId={waId} />;
};

import { MEASUREMENT_UA_PATTERN } from './GoogleAnalytics';
import { isAdminDevice } from './MarkAdminDevice';

/**
 * 네이버 애널리틱스(wcslog.js) 전역을 안전하게 다루는 얇은 래퍼.
 *
 * wcslog.js 가 하는 일
 * - 로드되면 `window.wcs_do`(= wcs.pageview)를 만든다. 스스로 페이지뷰를 보내지는 않는다.
 * - wcs_do() 를 부를 때마다 그 순간의 location.href 를 wcs.naver.com/b 로 sendBeacon 한다.
 *   → 부르는 쪽(NaverPageviewTracker)이 "언제 한 페이지로 셀지"를 정한다.
 *
 * 왜 따로 부르나: Next.js 는 링크를 눌러도 문서를 새로 받지 않는다(클라이언트 라우팅).
 * 네이버 설치 코드는 로드 때 wcs_do() 를 한 번만 불러서, 그대로 두면 첫 화면만 세고 끝난다.
 */

/** 네이버 애널리틱스 스크립트 — next.config.ts CSP script-src 에 이 호스트만 열려 있다 */
export const NAVER_WCS_SRC = 'https://wcs.pstatic.net/wcslog.js';

declare global {
  // eslint-disable-next-line @typescript-eslint/consistent-type-definitions
  interface Window {
    wcs?: unknown;
    wcs_add?: Record<string, string>;
    wcs_do?: () => void;
  }
}

/**
 * 이 브라우저의 방문을 네이버로 보내도 되는가 — GA 와 같은 제외 규칙.
 * - 관리자 기기(/admin 을 열었거나 운영자 계정으로 로그인한 브라우저)
 * - 자동화 브라우저(navigator.webdriver — Playwright·Puppeteer 등)
 * - 측정 도구(Lighthouse·HeadlessChrome)
 * 스크립트는 그대로 받고 전송만 막는다: 측정 때만 스크립트가 빠지면 성능 점수가
 * 실제 사용자보다 좋게 나와 지난 측정과 비교할 수 없게 된다(GoogleAnalytics 와 같은 이유).
 */
export const shouldSendNaverPageview = (): boolean => {
  if (isAdminDevice()) return false;
  if (navigator.webdriver === true) return false;
  if (MEASUREMENT_UA_PATTERN.test(navigator.userAgent)) return false;
  return true;
};

/**
 * 지금 화면을 네이버에 페이지뷰 한 번으로 보낸다.
 * 스크립트가 아직 안 왔거나(lazyOnload) 제외 대상이면 보내지 않고 false 를 돌려준다.
 */
export const sendNaverPageview = (waId: string): boolean => {
  if (typeof window.wcs_do !== 'function') return false;
  if (!shouldSendNaverPageview()) return false;
  try {
    window.wcs_add = window.wcs_add ?? {};
    window.wcs_add.wa = waId;
    window.wcs_do();
    return true;
  } catch {
    // 분석 도구 오류로 화면이 깨지면 안 된다 — 조용히 넘어간다
    return false;
  }
};

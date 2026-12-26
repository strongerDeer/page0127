import { isAnalyticsOrigin } from './analyticsOrigin';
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
  if (!isAnalyticsOrigin() || isAdminDevice()) return false;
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

/**
 * wcslog.js 가 실행 끝에 스스로 덧붙이는 광고 식별 모듈 주소(앞부분).
 * 원본(2026-11-30 확인): `wcs.gvar.head.appendChild(nacm)` 로 <head> 에 딱 한 번 붙인다.
 */
export const NAVER_AD_SYNC_SRC_PREFIX =
  'https://ssl.pstatic.net/melona/libs/gfp-nac-module/';

const isNaverAdSyncScript = (node: Node): boolean =>
  node instanceof HTMLScriptElement &&
  node.src.startsWith(NAVER_AD_SYNC_SRC_PREFIX);

/**
 * wcslog.js 가 실행되는 동안만 <head> 의 appendChild 를 감싸, 광고 식별 모듈 script 만 버린다.
 * 돌려받은 함수를 부르면(onLoad·onError) 원래대로 돌아간다.
 *
 * 왜 이렇게 하나
 * - 이 모듈은 CSP 에서 일부러 막아 두었다(방문 집계엔 필요 없고, "광고 쿠키 안 씀" 처리방침과 어긋남).
 *   그런데 막힌 채로 붙으면 브라우저가 CSP 위반을 콘솔에 찍는다 — 이건 JS 로 숨길 수 없고
 *   (console.error 를 덮어도 브라우저가 직접 찍는다), 붙은 뒤 지워도 이미 늦다.
 *   → 태그가 DOM 에 들어가기 전에 버려야 요청도, CSP 검사도, 콘솔 에러도 없다.
 * - 범위를 최소로: Node.prototype 이 아니라 head 요소 하나의 "자기 속성"으로만 덮고,
 *   wcslog.js 실행(몇 ms)이 끝나면 지운다 → 프로토타입의 원래 appendChild 가 다시 보인다.
 *   React·GA·Clarity 의 DOM 조작에는 끼어들지 않는다.
 */
export const blockNaverAdSync = (): (() => void) => {
  const head = document.head;
  // 이미 다른 데서 head 에 자기 속성을 달아 뒀다면 건드리지 않는다(겹쳐 덮지 않기)
  if (Object.prototype.hasOwnProperty.call(head, 'appendChild')) {
    return () => {};
  }

  const original = Node.prototype.appendChild;
  const guarded = function <T extends Node>(this: Node, node: T): T {
    // 버린 태그도 그대로 돌려준다 — wcslog.js 가 이어서 nacm.onload 를 다는데,
    // 붙지 않았으니 영영 불리지 않는다(지금 CSP 로 막힌 상태와 같은 결과)
    if (isNaverAdSyncScript(node)) return node;
    return original.call(this, node) as T;
  };

  Object.defineProperty(head, 'appendChild', {
    value: guarded,
    configurable: true,
    writable: true,
  });

  let restored = false;
  return () => {
    if (restored) return;
    restored = true;
    // 우리가 단 속성일 때만 지운다
    if (head.appendChild === guarded) {
      delete (head as unknown as Record<string, unknown>).appendChild;
    }
  };
};

/**
 * wcslog.js 를 lazyOnload 와 같은 시점에 붙인다: window load 뒤, 브라우저가 한가할 때.
 * (Clarity 를 afterInteractive 로 붙였을 때 모바일 TBT 가 늘었던 경험 — NaverAnalytics.tsx 참고)
 *
 * 삽입 바로 앞에서 blockNaverAdSync 를 걸고, load·error 중 먼저 오는 쪽에서 푼다.
 * → 차단 설치와 script 삽입이 같은 함수 안에서 순서대로 일어나 실행 순서에 기대지 않는다.
 * 돌려받은 함수: 아직 안 붙였으면 예약을 취소하고, 차단이 걸려 있으면 푼다(언마운트용).
 */
export const loadNaverWcs = ({
  onLoad,
}: {
  onLoad: () => void;
}): (() => void) => {
  if (!isAnalyticsOrigin()) return () => {};
  // 이미 붙어 있으면(HMR 등) 다시 붙이지 않는다
  if (document.querySelector(`script[src="${NAVER_WCS_SRC}"]`)) {
    if (typeof window.wcs_do === 'function') onLoad();
    return () => {};
  }

  let cancelled = false;
  let unblock: (() => void) | null = null;
  let idleId: number | null = null;
  let timeoutId: ReturnType<typeof setTimeout> | null = null;

  const inject = () => {
    if (cancelled) return;
    unblock = blockNaverAdSync(); // ① 먼저 걸고
    const script = document.createElement('script');
    script.src = NAVER_WCS_SRC;
    script.async = true;
    script.onload = () => {
      unblock?.(); // wcslog.js 는 실행 중에 모듈을 붙이고, onload 는 실행이 끝난 뒤 온다
      onLoad();
    };
    script.onerror = () => unblock?.();
    document.body.appendChild(script); // ② 그다음 붙인다
  };

  const scheduleIdle = () => {
    if ('requestIdleCallback' in window) {
      idleId = window.requestIdleCallback(inject);
    } else {
      timeoutId = setTimeout(inject, 1); // Safari 일부 버전 — next/script 와 같은 대체
    }
  };

  if (document.readyState === 'complete') scheduleIdle();
  else window.addEventListener('load', scheduleIdle, { once: true });

  return () => {
    cancelled = true;
    window.removeEventListener('load', scheduleIdle);
    if (idleId !== null) window.cancelIdleCallback(idleId);
    if (timeoutId !== null) clearTimeout(timeoutId);
    unblock?.();
  };
};

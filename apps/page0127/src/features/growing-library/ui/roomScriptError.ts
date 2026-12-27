import { setClarityTag } from '@/shared/lib/analytics/clarity';

// 다른 출처의 스크립트 예외는 브라우저가 파일명·스택을 지우기도 한다.
// 실행 중인 스크립트가 확인되는 경우에만 출처를 분류한다. 진입 사이트로 추정하지 않는다.
const scriptSource = (src?: string) => {
  if (!src) return 'unknown';
  try {
    const { origin, hostname } = new URL(src);
    if (origin === location.origin) return 'site';
    if (hostname.endsWith('.clarity.ms')) return 'clarity';
    if (hostname === 'www.googletagmanager.com') return 'gtag';
    if (hostname === 'wcs.pstatic.net') return 'wcs';
    return 'external';
  } catch {
    return 'unknown';
  }
};

export const observeRoomScriptError = () => {
  const onError = (event: ErrorEvent) => {
    if (event.error || !/^Script error\.?$/i.test(event.message)) return;
    window.removeEventListener('error', onError);
    const script = document.currentScript;
    const source = scriptSource(
      event.filename || (script instanceof HTMLScriptElement ? script.src : '')
    );
    // 원문, URL, 사용자명, 책 정보는 보내지 않는다. 오류 전파나 기본 보고도 막지 않는다.
    setClarityTag('room_script_error', `${document.readyState}_${source}`);
  };
  window.addEventListener('error', onError);
  return () => window.removeEventListener('error', onError);
};

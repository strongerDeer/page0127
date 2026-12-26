// 운영 빌드를 저장해서 다시 열어도 현재 문서의 실제 주소만 신뢰한다.
// blob: URL도 원본과 origin이 같을 수 있어 protocol까지 확인한다.
const SITE_ORIGIN = 'https://page0127.com';

export const isAnalyticsOrigin = () =>
  typeof location !== 'undefined' &&
  location.protocol === 'https:' &&
  location.origin === SITE_ORIGIN;

export const ANALYTICS_ORIGIN_JS = `(location.protocol === 'https:' && location.origin === '${SITE_ORIGIN}')`;

import { isPrivateHost } from './localTestLogin';

/**
 * 리디렉션 주소의 앞부분(origin)을 정한다.
 *
 * 로컬 미리보기는 `next start --hostname 0.0.0.0` 으로 떠서 request.url 이
 * http://0.0.0.0:3002/… 로 찍힌다. 그대로 쓰면 localhost:3002 에서 로그인한 사람이
 * 0.0.0.0:3002 로 보내져 쿠키(호스트별)가 안 보이고 로그아웃처럼 보인다(2026-12-04 HJ).
 *
 * - 서버가 0.0.0.0 으로 찍힐 때만 브라우저가 실제로 연 주소(Host 헤더)를 쓴다
 * - Host 는 사설망 주소(localhost·192.168…)일 때만 믿는다 — 아무 값이나 넣어 외부로 보내지 못하게
 * - 운영(Vercel)은 request.url 이 진짜 도메인이라 지금과 똑같이 동작한다
 */
export const toRequestOrigin = (
  requestUrl: string,
  hostHeader: string | null
): string => {
  const url = new URL(requestUrl);
  if (url.hostname !== '0.0.0.0' || !hostHeader) return url.origin;
  try {
    const candidate = new URL(`${url.protocol}//${hostHeader}`);
    return isPrivateHost(candidate.hostname) ? candidate.origin : url.origin;
  } catch {
    return url.origin;
  }
};

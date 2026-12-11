import { isPrivateHost } from './localTestLogin';

/**
 * 리디렉션 주소의 앞부분(origin)을 정한다.
 *
 * 로컬 서버의 request.url 에는 바인딩 주소나 Next 의 정규화된 localhost 가 들어올 수 있다.
 * 콜백을 브라우저가 연 호스트로 돌려보내야 로그인 쿠키와 임시 서재를 이어서 읽을 수 있다.
 * 공개 도메인에서는 request.url 을 사용한다.
 */
export const toRequestOrigin = (
  requestUrl: string,
  hostHeader: string | null
): string => {
  const url = new URL(requestUrl);
  const wildcard = url.hostname === '0.0.0.0';
  if ((!wildcard && url.hostname !== 'localhost') || !hostHeader)
    return url.origin;
  try {
    const candidate = new URL(`${url.protocol}//${hostHeader}`);
    if (wildcard)
      return isPrivateHost(candidate.hostname) ? candidate.origin : url.origin;

    // NextURL 은 127.0.0.1 과 [::1] 을 localhost 로 정규화한다.
    const loopback =
      candidate.hostname === '127.0.0.1' || candidate.hostname === '[::1]';
    return loopback && candidate.port === url.port
      ? candidate.origin
      : url.origin;
  } catch {
    return url.origin;
  }
};

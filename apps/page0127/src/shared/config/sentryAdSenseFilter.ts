/**
 * PAGE0127-3Y — 8건 모두 GoogleAdSenseInfeed에서 RSC 응답이 끝나기 전에 연결이 닫혔다.
 * 운영 번들에서는 Sentry가 풀어 보여 주는 'Connection closed.'가 React #412로 들어온다.
 * 일반 연결 오류는 같은 문구를 쓸 수 있어 RSC 스택이 확인될 때만 거른다.
 */
export const isAdSenseRscDisconnect = (
  error: unknown,
  userAgent: string
): boolean => {
  if (
    !(error instanceof Error) ||
    !/\bGoogleAdSenseInfeed\b/i.test(userAgent)
  ) {
    return false;
  }

  return (
    error.message.startsWith('Minified React error #412;') ||
    (error.message === 'Connection closed.' &&
      error.stack?.includes('react-server-dom-webpack-client.browser') === true)
  );
};

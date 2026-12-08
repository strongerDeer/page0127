/**
 * 어드민 첫 화면이 어느 단계에서 늦는지 재는 로그(2026-12-08, 흰 화면 진단 B안).
 *
 * - console.warn 인 이유: 운영 빌드는 removeConsole 로 log/info 를 지운다(error·warn 만 남김).
 *   Sentry captureConsole 은 error 만 보내서 이 줄로 알림이 늘지는 않는다.
 * - 어드민은 하루 몇 번만 열어서 매번 남겨도 로그가 많지 않다.
 * - Vercel 로그에서 "[admin-timing]" 으로 검색하면 단계별 ms 가 나온다.
 *   auth 가 크면 Auth 서버 왕복·콜드 스타트, nav-badges 가 크면 DB 쪽이다.
 * - 컴포넌트 본문에서 Date.now() 를 부르면 react-hooks/purity 에 걸려서, 재는 일은 이 함수가 맡는다.
 */
export type AdminTimingStep = 'auth' | 'nav-badges';

export const timeAdminStep = async <T>(
  step: AdminTimingStep,
  run: () => Promise<T>,
  now: () => number = Date.now
): Promise<T> => {
  const startedAt = now();
  try {
    return await run();
  } finally {
    // 실패(404·조회 에러)여도 걸린 시간은 남긴다 — 느리게 실패한 경우가 제일 궁금하다
    console.warn(`[admin-timing] ${step} ${now() - startedAt}ms`);
  }
};

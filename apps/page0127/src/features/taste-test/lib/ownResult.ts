/**
 * "이 답은 이 브라우저에서 내가 풀었다" 표시 — localStorage 에 답 문자열(?a= 값)만 남긴다.
 *
 * 왜 필요한가(2026-12-04 HJ A안): 결과 주소의 ?a= 만 보고 내 결과로 판단하면,
 * 주소창을 그대로 복사해 보낸 링크를 연 친구도 주인 화면(결과 저장·공유 버튼)을 본다.
 * 주소는 누구에게나 복사되는 공개 값이라 "누가 주인인가"는 브라우저 쪽에 둔다.
 * - 테스트를 끝낼 때·내 지난 결과를 열 때 적는다
 * - 다른 브라우저에서 열면 표시가 없어 '친구의 독서 성향'으로 보인다(폰에서 푼 걸 PC 에서 열 때도 마찬가지)
 * - 저장소가 막힌 환경(시크릿·차단)에선 조용히 넘어간다 — 그 경우 친구 화면으로 보일 뿐 깨지지 않는다
 */
export const OWN_RESULTS_KEY = 'page0127:taste-test-own';
/** 다시 하기를 반복해도 끝없이 늘지 않게 최근 것만 */
const MAX_OWN_RESULTS = 20;

const listeners = new Set<() => void>();

export const readOwnResults = (): string[] => {
  try {
    const raw = window.localStorage.getItem(OWN_RESULTS_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed)
      ? parsed.filter((v): v is string => typeof v === 'string')
      : [];
  } catch {
    return [];
  }
};

export const rememberOwnResult = (param: string) => {
  try {
    const next = [param, ...readOwnResults().filter((p) => p !== param)].slice(
      0,
      MAX_OWN_RESULTS
    );
    window.localStorage.setItem(OWN_RESULTS_KEY, JSON.stringify(next));
  } catch {
    // 저장소를 못 쓰면 표시 없이 넘어간다(위 설명)
  }
  listeners.forEach((l) => l());
};

/** useSyncExternalStore 구독 — 다른 탭에서 테스트를 끝낸 것(storage 이벤트)도 반영 */
export const subscribeOwnResults = (listener: () => void) => {
  listeners.add(listener);
  window.addEventListener('storage', listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', listener);
  };
};

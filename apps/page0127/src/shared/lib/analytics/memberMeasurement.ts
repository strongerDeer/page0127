import { isAnalyticsOrigin } from './analyticsOrigin';
import { isAdminDevice } from './MarkAdminDevice';
import { trackEvent } from './trackEvent';

import type { RecordingPolicy } from './clarity';

// 같은 문서에서 인증 복귀·온보딩·녹화 제외가 동시에 물으면 1회만 조회한다.
// 계정 전환을 고려해 완료된 판정은 캐시하지 않는다.
let pending: Promise<RecordingPolicy | null> | undefined;
export function readRecordingPolicy() {
  pending ??= fetch('/api/auth/recording', { credentials: 'same-origin' })
    .then((res) => (res.ok ? (res.json() as Promise<RecordingPolicy>) : null))
    .catch(() => null)
    .finally(() => {
      pending = undefined;
    });
  return pending;
}

export async function canMeasureMember() {
  if (!isAnalyticsOrigin() || isAdminDevice() || navigator.webdriver)
    return false;
  const policy = await readRecordingPolicy();
  if (policy?.demo || policy?.excluded) return false;
  return policy?.member === true ? true : null;
}

const STARTED = 'page0127:onboarding-started';
export async function observeOnboarding() {
  if (!(await canMeasureMember())) return;
  try {
    if (sessionStorage.getItem(STARTED)) return;
    sessionStorage.setItem(STARTED, '1');
  } catch {
    // 중복을 막을 수 없으면 추정하지 않는다.
    return;
  }
  trackEvent('onboarding_start');
}

export function endOnboardingObservation() {
  try {
    sessionStorage.removeItem(STARTED);
  } catch {
    // 분석용 저장소는 인증·가입과 무관하다.
  }
}

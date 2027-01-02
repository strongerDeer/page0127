'use client';

import { useEffect } from 'react';

import { usePathname, useSearchParams } from 'next/navigation';

import {
  canMeasureMember,
  endOnboardingObservation,
} from '@/shared/lib/analytics/memberMeasurement';
import { trackEvent } from '@/shared/lib/analytics/trackEvent';

import {
  readSignupMethod,
  SIGNUP_RECEIPT,
  SIGNUP_WELCOME_PARAM,
} from '../model/signupWelcome';

// 루트에 한 번만 설치한다. 이전 렌더의 searchParams 대신 현재 주소에서
// 동기적으로 표시를 소비해야 StrictMode와 비동기 회원 판정 중에도 중복되지 않는다.
export function reportSignupArrival() {
  const url = new URL(window.location.href);
  const method = readSignupMethod(url.searchParams.get(SIGNUP_WELCOME_PARAM));
  if (!method) return;
  const location =
    url.pathname === '/books/add' &&
    url.searchParams.get('from') === 'reading-stats'
      ? 'blog_reading_stats_record'
      : url.pathname.startsWith('/typing/') && url.searchParams.has('resume')
        ? 'typing_result_login'
        : url.pathname.startsWith('/taste-test/') &&
            url.searchParams.get('claim') === '1'
          ? 'taste_test_join'
          : undefined;
  url.searchParams.delete(SIGNUP_WELCOME_PARAM);
  window.history.replaceState(null, '', url.href);
  const receipt = SIGNUP_RECEIPT + '=' + method;
  try {
    if (!document.cookie.split(';').some((part) => part.trim() === receipt))
      return;
    document.cookie = SIGNUP_RECEIPT + '=; Path=/; Max-Age=0; SameSite=Lax';
  } catch {
    return;
  }
  endOnboardingObservation();
  void canMeasureMember().then((allowed) => {
    if (allowed)
      trackEvent('sign_up', { method, ...(location ? { location } : {}) });
  });
}

export const SignupTracker = () => {
  const pathname = usePathname();
  const params = useSearchParams();
  useEffect(() => {
    if (params.has(SIGNUP_WELCOME_PARAM)) reportSignupArrival();
  }, [pathname, params]);
  return null;
};

'use client';

import { useEffect } from 'react';

import { readLoginObservation } from './loginOutcome';
import { canMeasureMember } from './memberMeasurement';
import { trackEvent } from './trackEvent';

const report = async (historyReturn: boolean) => {
  const result = readLoginObservation(historyReturn);
  if (!result) return;
  const { event, method, destination } = result.observation;
  if (event === 'login_success') {
    const allowed = await canMeasureMember();
    // 판정 실패 시 성공을 지우지 않는다. 쿠키 유효 시간 내 재진입 때 재확인한다.
    if (allowed === null || !result.claim() || !allowed) return;
  } else if (!result.claim()) return;
  trackEvent(event, method ? { method } : undefined);
  if (destination) trackEvent(destination);
};

export const LoginOutcomeTracker = () => {
  useEffect(() => {
    const navigation = performance.getEntriesByType('navigation')[0] as
      PerformanceNavigationTiming | undefined;
    void report(navigation?.type === 'back_forward');

    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) void report(true);
    };
    window.addEventListener('pageshow', onPageShow);
    return () => window.removeEventListener('pageshow', onPageShow);
  }, []);
  return null;
};

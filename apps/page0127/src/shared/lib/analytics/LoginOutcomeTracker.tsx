'use client';

import { useEffect } from 'react';

import { takeLoginObservation } from './loginOutcome';
import { trackEvent } from './trackEvent';

const report = (historyReturn: boolean) => {
  const observation = takeLoginObservation(historyReturn);
  if (!observation) return;
  const { event, method } = observation;
  trackEvent(event, method ? { method } : undefined);
};

export const LoginOutcomeTracker = () => {
  useEffect(() => {
    const navigation = performance.getEntriesByType('navigation')[0] as
      PerformanceNavigationTiming | undefined;
    report(navigation?.type === 'back_forward');

    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) report(true);
    };
    window.addEventListener('pageshow', onPageShow);
    return () => window.removeEventListener('pageshow', onPageShow);
  }, []);
  return null;
};

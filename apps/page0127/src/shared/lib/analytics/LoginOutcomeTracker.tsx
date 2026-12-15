'use client';

import { useEffect } from 'react';

import { takeLoginOutcome } from './loginOutcome';
import { trackEvent } from './trackEvent';

export const LoginOutcomeTracker = () => {
  useEffect(() => {
    const result = takeLoginOutcome();
    if (result) trackEvent(result);
  }, []);
  return null;
};

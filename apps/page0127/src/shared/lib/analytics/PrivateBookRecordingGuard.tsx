'use client';

import { useLayoutEffect } from 'react';

import { stopClarity } from './clarity';

// 서버가 먼저 그린 문서는 로더에서 제외하고, 앱 내부 이동은 DOM 변경을
// 녹화기가 수집하기 전에 중단한다. 이 문서에서는 다시 녹화를 시작하지 않는다.
export const PrivateBookRecordingGuard = () => {
  useLayoutEffect(() => {
    if (window.privateBooksVisible) return;
    window.privateBooksVisible = true;
    stopClarity();
  }, []);
  return <span hidden data-private-books='' data-clarity-mask='true' />;
};

'use client';

import { useEffect } from 'react';

import { trackEvent } from './trackEvent';

/** 푸시를 눌러 열 때 서비스워커(public/sw.js)가 주소에 붙이는 표시 */
const PUSH_OPEN_PARAM = 'np';

/**
 * 푸시 알림을 눌러 열렸는지 GA 로 알린다(notification_open) — 화면에는 아무것도 그리지 않는다.
 *
 * 서비스워커는 gtag 를 쓸 수 없어서, 열 주소에 ?np=알림종류 를 붙여 두고 여기서 읽는다.
 * 보낸 뒤에는 주소에서 지워(replaceState) 새로고침·공유로 다시 세지 않게 한다.
 * useSearchParams 대신 window.location 을 읽는다 — Suspense 경계 없이 루트에 둘 수 있다.
 */
export const PushOpenTracker = () => {
  useEffect(() => {
    const url = new URL(window.location.href);
    const kind = url.searchParams.get(PUSH_OPEN_PARAM);
    if (kind === null) return;

    trackEvent('notification_open', { kind });

    url.searchParams.delete(PUSH_OPEN_PARAM);
    // history.state 를 그대로 넘겨야 Next 라우터가 상태를 잃지 않는다
    window.history.replaceState(window.history.state, '', url.toString());
  }, []);

  return null;
};

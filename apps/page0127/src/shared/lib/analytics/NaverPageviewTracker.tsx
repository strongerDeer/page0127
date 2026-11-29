'use client';

import { useCallback, useEffect, useRef } from 'react';

import { usePathname } from 'next/navigation';
import Script from 'next/script';

import { NAVER_WCS_SRC, sendNaverPageview } from './naverWcs';

/**
 * 네이버 애널리틱스 스크립트를 붙이고, 경로가 바뀔 때마다 페이지뷰를 보낸다.
 *
 * 흐름
 *   1. 첫 진입: 스크립트가 lazyOnload(페이지 load 뒤 브라우저가 한가할 때)로 도착 → onLoad 에서 1회
 *   2. 페이지 이동: usePathname 이 바뀌면 effect 에서 1회
 *      (스크립트가 아직 안 왔으면 건너뛰고, 도착했을 때 onLoad 가 그때의 화면을 센다)
 *
 * 같은 경로를 두 번 세지 않도록 마지막으로 보낸 경로를 ref 에 기억한다.
 * - React StrictMode(개발)에서 effect 가 두 번 돌아도 한 번만 나간다
 * - onLoad 와 effect 가 같은 순간에 겹쳐도 한 번만 나간다
 * 쿼리(?tab=)만 바뀌는 건 같은 페이지로 본다 — useSearchParams 를 쓰면 루트 레이아웃 아래
 * 모든 정적 페이지가 Suspense 경계를 요구받아(CSR bailout) 득보다 실이 크다.
 *
 * onLoad 는 처음 렌더 때의 콜백을 쥐고 있을 수 있어서, 현재 경로는 ref 로 읽는다.
 */
export const NaverPageviewTracker = ({ waId }: { waId: string }) => {
  const pathname = usePathname();
  const currentPathRef = useRef(pathname);
  const lastSentPathRef = useRef<string | null>(null);

  const sendIfNew = useCallback(() => {
    const path = currentPathRef.current;
    if (lastSentPathRef.current === path) return;
    if (sendNaverPageview(waId)) lastSentPathRef.current = path;
  }, [waId]);

  useEffect(() => {
    currentPathRef.current = pathname;
    sendIfNew();
  }, [pathname, sendIfNew]);

  return (
    <Script src={NAVER_WCS_SRC} strategy='lazyOnload' onLoad={sendIfNew} />
  );
};

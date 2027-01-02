'use client';

import { useEffect } from 'react';

import { usePathname } from 'next/navigation';

// 검색·탭·welcome 정리처럼 문서 경로가 그대로인 변경은 별도 조회로 세지 않는다.
export const GaRouteTracker = () => {
  const pathname = usePathname();
  useEffect(() => {
    window.dispatchEvent(new Event('page0127:route'));
  }, [pathname]);
  return null;
}

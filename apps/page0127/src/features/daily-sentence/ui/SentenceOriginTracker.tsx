'use client';

import { Suspense, useEffect } from 'react';

import { usePathname, useSearchParams } from 'next/navigation';

import { rememberSentenceOrigin } from '../model/sentenceOrigin';

/**
 * 공개 레이아웃에 깔아 두는 보이지 않는 기록기 — 페이지를 옮길 때마다 주소를 적어 둔다.
 * 오늘의 문장 모달(@modal/(.)sentence)은 닫을 때 이 주소로 돌아간다.
 */
const Tracker = () => {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const search = searchParams.toString();

  useEffect(() => {
    rememberSentenceOrigin(pathname, search);
  }, [pathname, search]);

  return null;
};

// useSearchParams 는 Suspense 경계가 없으면 레이아웃 아래 전체가 클라이언트 렌더로 밀린다
export const SentenceOriginTracker = () => (
  <Suspense fallback={null}>
    <Tracker />
  </Suspense>
);

'use client';

import { Suspense, useEffect } from 'react';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';

import {
  rememberSentenceOrigin,
  takeSentenceReturnFix,
} from '../model/sentenceOrigin';

/**
 * 공개 레이아웃에 깔아 두는 보이지 않는 기록기.
 * - 페이지를 옮길 때마다 주소를 적어 둔다 → 오늘의 문장 모달을 연 페이지.
 * - 모달을 닫으며 뒤로 간 뒤 도착지가 연 페이지가 아니면 그 페이지로 바로잡는다(안전망).
 */
const Tracker = () => {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const search = searchParams.toString();

  useEffect(() => {
    const fix = takeSentenceReturnFix(pathname, search);
    if (fix) {
      router.replace(fix, { scroll: false });
      return;
    }
    rememberSentenceOrigin(pathname, search);
  }, [pathname, search, router]);

  return null;
};

// useSearchParams 는 Suspense 경계가 없으면 레이아웃 아래 전체가 클라이언트 렌더로 밀린다
export const SentenceOriginTracker = () => (
  <Suspense fallback={null}>
    <Tracker />
  </Suspense>
);

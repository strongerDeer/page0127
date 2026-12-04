'use client';

import { useEffect, useRef } from 'react';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';

import { toast } from 'sonner';

import { saveTasteTestResultAction } from '../api/saveTasteTestResultAction';
import { CLAIM_PARAM, readPersonalResult } from '../lib/answerParam';

/**
 * 가입하고 돌아온 결과 화면(?a=…&claim=1)에서 결과를 내 기록에 한 번 담는다 (HJ 12/4 B안).
 *
 * 흐름: 결과 "내 책장 만들기" → /login → (새 사용자) 온보딩 → /taste-test/{타입}?a=…&claim=1 → 여기서 저장
 * - 저장은 서버 액션이 로그인·답 검사·같은 답 중복까지 맡는다(비로그인이면 조용히 건너뜀)
 * - 끝나면 주소에서 claim 만 지운다 — 새로고침·뒤로 가기로 다시 저장하지 않게
 * - useRef: 개발 모드 StrictMode 가 effect 를 두 번 돌려도 한 번만 부른다
 */
export const ClaimTasteTestResult = ({ slug }: { slug: string }) => {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const done = useRef(false);

  const answerParam = params.get('a');
  const claim = params.get(CLAIM_PARAM) === '1';

  useEffect(() => {
    if (!claim || done.current) return;
    done.current = true;

    const clearClaim = () => {
      const next = new URLSearchParams(params.toString());
      next.delete(CLAIM_PARAM);
      router.replace(`${pathname}?${next.toString()}`, { scroll: false });
    };

    // 다른 타입 주소에 답만 붙여 온 경우 등은 저장하지 않는다
    if (!answerParam || !readPersonalResult(answerParam, slug)) {
      clearClaim();
      return;
    }

    void saveTasteTestResultAction(answerParam, 'taste_test_join', {
      skipIfSaved: true,
    })
      .then((result) => {
        if (result.saved) toast.success('테스트 결과를 내 기록에 담았어요');
      })
      .catch(() => undefined)
      .finally(clearClaim);
  }, [claim, answerParam, slug, params, pathname, router]);

  return null;
};

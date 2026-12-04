'use client';

import { useEffect, useRef } from 'react';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';

import { toast } from 'sonner';

import { saveTasteTestResultAction } from '../api/saveTasteTestResultAction';
import {
  CLAIM_PARAM,
  readPersonalResult,
  sanitizeEntry,
} from '../lib/answerParam';

/**
 * 결과 화면(?a=…&claim=…)에서 결과를 내 기록에 한 번 담는다.
 *
 * 들어오는 두 길:
 * - 테스트를 다 풀고 바로(claim={들어온 문}) — 결과를 먼저 보여 주고 저장은 뒤에서(2026-12-04 리뷰)
 * - 결과 "내 책장 만들기" → /login → (새 사용자) 온보딩 → claim=1 로 돌아옴 (HJ 12/4 B안)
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
  // claim 값: '1' = 가입하고 돌아옴, 그 밖 = 방금 다 푼 테스트의 들어온 문(?from=)
  const claimValue = params.get(CLAIM_PARAM);
  const claim = claimValue !== null;
  const entry =
    claimValue === '1' ? 'taste_test_join' : sanitizeEntry(claimValue);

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

    void saveTasteTestResultAction(answerParam, entry, {
      skipIfSaved: true,
    })
      .then((result) => {
        if (result.saved) toast.success('테스트 결과를 내 기록에 담았어요');
      })
      .catch(() => undefined)
      .finally(clearClaim);
  }, [claim, entry, answerParam, slug, params, pathname, router]);

  return null;
};

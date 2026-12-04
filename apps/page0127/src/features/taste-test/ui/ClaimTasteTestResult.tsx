'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';

import { Button } from '@repo/ui';
import { RotateCcw } from 'lucide-react';
import { toast } from 'sonner';

import { trackEvent } from '@/shared/lib/analytics/trackEvent';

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
 * - 저장 오류면 claim 을 남기고 '다시 시도' 버튼을 띄운다(새로고침해도 다시 시도된다)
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

  // 저장이 실패(네트워크·DB 오류)하면 claim 을 지우지 않고 다시 시도 버튼을 보여 준다(2026-12-04 리뷰).
  // 비로그인·체험·같은 답 이미 있음은 "실패"가 아니라 저장할 일이 없는 것 → 조용히 끝낸다.
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);

  const clearClaim = useCallback(() => {
    const next = new URLSearchParams(params.toString());
    next.delete(CLAIM_PARAM);
    router.replace(`${pathname}?${next.toString()}`, { scroll: false });
  }, [params, pathname, router]);

  const save = useCallback(async () => {
    if (!answerParam) return;
    setSaving(true);
    setFailed(false);
    try {
      const result = await saveTasteTestResultAction(answerParam, entry, {
        skipIfSaved: true,
      });
      if (result.saved) {
        toast.success('테스트 결과를 내 기록에 담았어요');
        trackEvent('taste_test_save', { type: slug, location: entry });
      }
      if (!result.saved && result.reason === 'error') {
        setFailed(true);
        return;
      }
      clearClaim();
    } catch {
      setFailed(true);
    } finally {
      setSaving(false);
    }
  }, [answerParam, entry, slug, clearClaim]);

  useEffect(() => {
    if (!claim || done.current) return;
    done.current = true;
    // 다른 타입 주소에 답만 붙여 온 경우 등은 저장하지 않는다
    if (!answerParam || !readPersonalResult(answerParam, slug)) {
      clearClaim();
      return;
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect -- 주소(claim)를 보고 한 번 서버에 저장하는 동기화
    void save();
  }, [claim, answerParam, slug, clearClaim, save]);

  if (!failed) return null;
  return (
    <div
      role='alert'
      className='flex items-center justify-between gap-3 rounded-xl border border-line-soft bg-card px-4 py-3 text-sm text-text-body'
    >
      <span className='break-keep'>결과를 내 기록에 저장하지 못했어요.</span>
      <Button
        type='button'
        variant='outline'
        size='sm'
        className='shrink-0 gap-1.5'
        disabled={saving}
        onClick={() => void save()}
      >
        <RotateCcw aria-hidden className='size-3.5' />
        다시 시도
      </Button>
    </div>
  );
};

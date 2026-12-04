'use client';

import { Button } from '@repo/ui';

import { markLoginStart } from '@/shared/lib/auth/loginStart';

/**
 * 로컬 전용 테스트 로그인 제출 버튼.
 *
 * 구글·카카오 버튼(useOAuthLogin)처럼 누르는 순간 "이 탭에서 방금 로그인을 시작했다"를 남긴다.
 * 그래야 로그인 뒤 PendingShelfClaimer 가 맛보기 책장(읽고 싶어요 담기)을 묻지 않고 바로 담고
 * "서재에 꽂았어요" 알림을 띄운다 — 운영 흐름과 똑같이 미리보기에서 확인할 수 있게(HJ 2026-12-04).
 */
export const LocalTestLoginButton = () => (
  <Button
    type='submit'
    variant='outline'
    className='h-12 w-full'
    onClick={() => markLoginStart()}
  >
    테스트 계정으로 로그인 (로컬 전용)
  </Button>
);

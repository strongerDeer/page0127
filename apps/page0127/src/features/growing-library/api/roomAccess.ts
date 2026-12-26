import { getAdminEmails, isAdminEmail } from '@/shared/lib/admin/config';

import 'server-only';

/**
 * 자라는 서재 첫 공개 스위치.
 * - true(지금, 2026-12-26 HJ "방 공개 먼저"): 로그인 회원 누구나 자기 방을 쓰고,
 *   비로그인도 남의 방(/아이디/room)을 구경한다.
 * - false(12/24 HJ "일단 관리자만"): 내 방·남의 방·서재 카드 모두 관리자만.
 * 다시 잠글 때는 이 한 줄과 roomAccess.test.ts 의 첫 테스트만 바꾼다.
 */
export const GROWING_LIBRARY_OPEN = true;

export const ROOM_ACCESS_MESSAGE = GROWING_LIBRARY_OPEN
  ? '로그인하면 자라는 서재를 이용할 수 있어요.'
  : '아직 자라는 서재를 이용할 수 없어요.';

type Viewer = { id: string; email?: string | null; is_anonymous?: boolean };

/** use: 회원 기능(내 방·꾸미기·방명록 쓰기·내보내기), view: 남의 방 구경과 서재 카드 */
export const growingLibraryAccess = (viewer: Viewer | null, open: boolean) => {
  const member = Boolean(viewer?.id && !viewer.is_anonymous);
  const use = member && (open || isAdminEmail(viewer?.email, getAdminEmails()));
  return { use, view: open || use };
};

export const canAccessGrowingLibrary = async (viewer: Viewer | null) =>
  growingLibraryAccess(viewer, GROWING_LIBRARY_OPEN).use;

export const canViewGrowingLibrary = async (viewer: Viewer | null) =>
  growingLibraryAccess(viewer, GROWING_LIBRARY_OPEN).view;

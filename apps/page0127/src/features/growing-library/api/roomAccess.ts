import { getAdminEmails, isAdminEmail } from '@/shared/lib/admin/config';

import 'server-only';

export const ROOM_ACCESS_MESSAGE = '아직 자라는 서재를 이용할 수 없어요.';

type Viewer = { id: string; email?: string | null; is_anonymous?: boolean };

// 첫 공개 전에는 방문 대상과 관계없이 요청한 사람의 관리자 권한만 확인한다.
export const canAccessGrowingLibrary = async (viewer: Viewer | null) =>
  Boolean(viewer?.id && !viewer.is_anonymous && isAdminEmail(viewer.email, getAdminEmails()));

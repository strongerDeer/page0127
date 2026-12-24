import 'server-only';

export const ROOM_ACCESS_MESSAGE = '로그인하면 자라는 서재를 이용할 수 있어요.';

type Viewer = { id: string; email?: string | null; is_anonymous?: boolean };

/**
 * 회원 기능(내 방·꾸미기·방명록 쓰기·내보내기)을 쓸 수 있는가.
 * 2026-12-24 HJ: 로그인 회원 누구나 + 비로그인은 남의 방 구경만(/아이디/room).
 * 구경은 이 함수를 거치지 않는다. 성장 미리보기·/library/preview 는 관리자 가드가 따로 있다.
 */
export const canAccessGrowingLibrary = async (viewer: Viewer | null) =>
  Boolean(viewer?.id && !viewer.is_anonymous);

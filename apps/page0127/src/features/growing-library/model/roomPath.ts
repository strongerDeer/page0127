/**
 * 자라는 서재 주소 — 로그인 규칙을 쿼리(?u=)가 아니라 경로로 나눈다.
 * - 내 방: /library/room (미들웨어가 로그인 필요로 막는다)
 * - 남의 방: /{아이디}/room (공개, 비로그인도 구경)
 */
export const MY_ROOM_PATH = '/library/room';

export const publicRoomPath = (username: string) =>
  `/${encodeURIComponent(username)}/room`;

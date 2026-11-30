/**
 * 사람이 낼 수 있는 타수 상한 — 기록 검사(서버)와 공유 그림 주소 검사(서버·브라우저)가 같이 쓴다.
 * lib/recordCheck 는 node:crypto(guestToken)를 끌고 와서 브라우저 컴포넌트가 import 하면 빌드가 깨진다
 * → 숫자만 따로 둔다.
 */
export const MAX_CPM = 1500;

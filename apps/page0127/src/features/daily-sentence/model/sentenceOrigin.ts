/**
 * 오늘의 문장 모달을 연 페이지 주소 — 닫으면 여기로 돌아간다.
 *
 * 예전엔 닫기가 router.back()(히스토리 한 칸 뒤)이라, 바로 전 칸이 서재가 아니거나 두 번 불리면
 * 서재보다 앞 페이지(예: 책 이야기)로 넘어갔다(HJ 2026-12-05). 모달은 사이트 안 이동(소프트 내비게이션)에서만
 * 뜨므로 같은 JS 세션의 모듈 변수에 두면 충분하다 — 새로고침하면 모달 대신 /sentence 페이지가 뜬다.
 */
let origin: string | null = null;

export const SENTENCE_PATH = '/sentence';

/** 지금 보고 있는 페이지를 기억한다. /sentence 자신은 돌아갈 곳이 아니라 건너뛴다 */
export const rememberSentenceOrigin = (pathname: string, search: string) => {
  if (pathname === SENTENCE_PATH) return;
  origin = search ? `${pathname}?${search}` : pathname;
};

export const getSentenceOrigin = () => origin;

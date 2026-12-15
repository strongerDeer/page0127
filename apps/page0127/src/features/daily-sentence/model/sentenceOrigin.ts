/**
 * 오늘의 문장 모달을 연 페이지 주소 — 닫을 때 돌아갈 곳.
 *
 * 예전엔 닫기가 router.back() 만이라, 바로 전 칸이 서재가 아니거나 두 번 불리면
 * 서재보다 앞 페이지(예: 책 이야기)로 넘어갔다(HJ 2026-12-05).
 * 지금은 ① 평소처럼 뒤로 가되(기록에 서재가 두 번 쌓이지 않게) ② 도착한 곳이 연 페이지가 아니면
 * 연 페이지로 바로잡는다(HJ 선택 "뒤로 가기 우선 + 안전망").
 * 모달은 사이트 안 이동(소프트 내비게이션)에서만 뜨므로 같은 JS 세션의 모듈 변수에 두면 충분하다.
 */
let origin: string | null = null;
let pendingReturn: { target: string; at: number } | null = null;

/** 닫고 이만큼 안에 도착한 곳만 확인한다 — 오래 남은 표시가 나중 이동을 엉뚱하게 바로잡지 않게 */
export const RETURN_CHECK_MS = 3_000;

export const SENTENCE_PATH = '/sentence';

const toUrl = (pathname: string, search: string) =>
  search ? `${pathname}?${search}` : pathname;

/** 지금 보고 있는 페이지를 기억한다. /sentence 자신은 돌아갈 곳이 아니라 건너뛴다 */
export const rememberSentenceOrigin = (pathname: string, search: string) => {
  if (pathname === SENTENCE_PATH) return;
  origin = toUrl(pathname, search);
};

export const getSentenceOrigin = () => origin;

/** 닫기 직전에 부른다 — 뒤로 간 다음 도착지를 확인할 수 있게 연 페이지를 걸어 둔다 */
export const markSentenceReturn = (now = Date.now()) => {
  pendingReturn = origin ? { target: origin, at: now } : null;
};

/**
 * 뒤로 간 뒤 도착한 주소를 넘기면, 연 페이지와 다를 때만 바로잡을 주소를 돌려준다(한 번 쓰면 지운다).
 * 아직 /sentence 에 있으면(이동 전) 걸어 둔 채로 기다린다.
 */
export const takeSentenceReturnFix = (
  pathname: string,
  search: string,
  now = Date.now()
) => {
  if (!pendingReturn || pathname === SENTENCE_PATH) return null;
  const { target, at } = pendingReturn;
  pendingReturn = null;
  if (now - at > RETURN_CHECK_MS) return null;
  return toUrl(pathname, search) === target ? null : target;
};

/** Safari 등에서 뒤로 가기가 같은 /sentence 에 머물면 원래 화면으로 직접 복귀한다. */
export function createSentenceClose(
  router: {
    back(): void;
    replace(path: string, options: { scroll: boolean }): void;
  },
  pathname: () => string
) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return {
    close() {
      if (timer !== undefined) return;
      const target = getSentenceOrigin() ?? '/';
      markSentenceReturn();
      timer = setTimeout(() => {
        timer = undefined;
        if (pathname() === SENTENCE_PATH)
          router.replace(target, { scroll: false });
      }, 800);
      router.back();
    },
    dispose() {
      clearTimeout(timer);
      timer = undefined;
    },
  };
}

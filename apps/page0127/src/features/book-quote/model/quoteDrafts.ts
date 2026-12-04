/** 도서 등록 폼에서 한 번에 적어 온 문장 — 한 번에 받는 개수의 상한 */
export const QUOTE_DRAFTS_MAX = 20;

/**
 * 한 번에 저장할 수 있는 문장 수 (addQuotesAction) — 등록 화면 칸(20)보다 넉넉하다.
 * 노션에 몰아 적은 문장을 한꺼번에 붙여넣으면 한 책에서 20개를 넘기도 해서다(2026-12-04).
 */
export const QUOTE_BATCH_MAX = 50;

/** 입력 중인 문장 한 줄 — 쪽수는 입력칸 그대로 문자열 */
export type QuoteDraftInput = { text: string; page: string };

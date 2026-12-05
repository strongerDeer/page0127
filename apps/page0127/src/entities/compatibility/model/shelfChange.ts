/** 분석에 쓰인 책 수 상한 — 분석 API 의 MAX_BOOKS_FOR_PROMPT 와 같아야 한다 */
export const COMPATIBILITY_PROMPT_BOOK_LIMIT = 30;

type ShelfBook = { created_at: string; updated_at?: string | null };

type ShelfChangeInput = {
  /** 마지막 분석(정렬된 쌍 기준 — 1은 user_id_1) */
  analysis: {
    created_at: string;
    analyzed_books_count_1: number;
    analyzed_books_count_2: number;
  };
  /** 지금의 완독·별점 책(상대는 공개 책만) — user_id_1 쪽 */
  books1: readonly ShelfBook[];
  /** user_id_2 쪽 */
  books2: readonly ShelfBook[];
};

/**
 * 마지막 분석 뒤 두 사람의 책장이 달라졌는지(2026-12-05 HJ: 변화 없으면 다시 분석하기를 숨긴다).
 *
 * 마이그레이션 없이 이미 저장된 값만으로 본다.
 * - 권수: 분석 때 저장한 권수(최대 30)와 지금 권수(최대 30)가 다르면 변화 — 삭제·공개 전환·완독 추가를 잡는다
 * - 시각: 분석 뒤에 만들어졌거나 수정된 책이 있으면 변화 — 30권을 넘긴 서재의 새 책을 잡는다
 *
 * 한계: 별점만 고친 경우는 updated_at 이 갱신될 때만 잡힌다. 놓치면 버튼이 숨은 채로 남는 쪽이라,
 * 틀려도 횟수를 아끼는 방향의 오류다.
 */
export const hasShelfChanged = ({
  analysis,
  books1,
  books2,
}: ShelfChangeInput): boolean => {
  const cap = (n: number) => Math.min(n, COMPATIBILITY_PROMPT_BOOK_LIMIT);
  if (
    cap(books1.length) !== analysis.analyzed_books_count_1 ||
    cap(books2.length) !== analysis.analyzed_books_count_2
  ) {
    return true;
  }
  const since = new Date(analysis.created_at).getTime();
  const isNewer = (book: ShelfBook) =>
    new Date(book.created_at).getTime() > since ||
    (!!book.updated_at && new Date(book.updated_at).getTime() > since);
  return books1.some(isNewer) || books2.some(isNewer);
};

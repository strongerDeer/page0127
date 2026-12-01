import type { Book } from '../types';

/**
 * 완독 시점을 얼마나 정확히 아는가.
 *
 * - date    완독 날짜를 안다 (completed_date)
 * - year    연도만 안다 (completed_year) — 인생책처럼 오래전에 읽은 책
 * - unknown 언제 읽었는지 모른다 — 전체 통계에만 들어간다
 *
 * 두 컬럼은 DB CHECK 로 함께 찰 수 없다(20261022000002). 그래도 날짜를 먼저 본다.
 */
export type CompletedPrecision = 'date' | 'year' | 'unknown';

type CompletedWhen = Pick<Book, 'completed_date' | 'completed_year'>;

export const getCompletedPrecision = (
  book: CompletedWhen
): CompletedPrecision => {
  if (book.completed_date) return 'date';
  if (book.completed_year) return 'year';
  return 'unknown';
};

/** 완독 연도. 날짜도 연도도 없으면 null — 어느 연도 책장에도 넣지 않는다 */
export const getCompletedYear = (book: CompletedWhen): number | null => {
  if (book.completed_date) {
    const year = Number(book.completed_date.slice(0, 4));
    return Number.isInteger(year) && year > 0 ? year : null;
  }
  return book.completed_year ?? null;
};

/** 화면 표시용: '2024-03-01' · '2015년' · null(모름) */
export const formatCompletedWhen = (book: CompletedWhen): string | null => {
  if (book.completed_date) return book.completed_date;
  if (book.completed_year) return `${book.completed_year}년`;
  return null;
};

/**
 * 완독 시점 정렬 키 — 날짜는 'YYYY-MM-DD', 연도만 알면 'YYYY', 모르면 null.
 *
 * 'YYYY' 는 같은 해의 'YYYY-MM-DD' 보다 문자열로 작다 → 최신순에서
 * "그 해 날짜 있는 책들 바로 뒤"에 선다(연도만 아는 책은 그 해 어딘가라서).
 */
const completedSortKey = (book: CompletedWhen): string | null => {
  if (book.completed_date) return book.completed_date;
  if (book.completed_year) return String(book.completed_year);
  return null;
};

/**
 * 완독 시점으로 두 책을 비교한다 — Array.prototype.sort 비교 함수.
 *
 * - 최신순(desc): 날짜 → 연도만 → 언제 읽었는지 모름(맨 뒤, SQL `DESC NULLS LAST`).
 *   예전엔 `completed_date ?? created_at` 으로 대신해서, 날짜 없이 최근 등록한 책이
 *   "방금 읽은 책"처럼 최신순 맨 앞에 섰다(HJ, 2026-12-01).
 * - 오래된순(asc): 최신순을 **정확히 뒤집는다** → 모름이 맨 앞(SQL `ASC NULLS FIRST`).
 *   날짜 없는 책은 대개 오래전에 읽어 날짜를 잊은 책이라 가장 오래된 쪽에 둔다(HJ, 2026-12-01).
 * - 키가 같으면(같은 날 완독, 둘 다 모름 등) 등록 시각으로 가른다.
 */
export const compareCompleted = (
  a: CompletedWhen & { created_at: string },
  b: CompletedWhen & { created_at: string },
  order: 'asc' | 'desc'
): number => {
  const newestFirst = compareNewestFirst(a, b);
  return order === 'desc' ? newestFirst : -newestFirst;
};

/** 최신순 기준 비교 — 오래된순은 이 결과의 부호만 뒤집는다 */
const compareNewestFirst = (
  a: CompletedWhen & { created_at: string },
  b: CompletedWhen & { created_at: string }
): number => {
  const keyA = completedSortKey(a);
  const keyB = completedSortKey(b);

  // 모르는 책은 최신순에서 맨 뒤
  if (keyA === null && keyB !== null) return 1;
  if (keyA !== null && keyB === null) return -1;

  if (keyA !== null && keyB !== null && keyA !== keyB) {
    return keyA < keyB ? 1 : -1;
  }
  if (a.created_at === b.created_at) return 0;
  return a.created_at < b.created_at ? 1 : -1;
};

/** 연도만 기록할 때 받을 수 있는 범위 — DB CHECK 와 아래쪽을 맞춘다 */
export const MIN_COMPLETED_YEAR = 1900;

export const isValidCompletedYear = (
  year: number,
  currentYear: number
): boolean =>
  Number.isInteger(year) && year >= MIN_COMPLETED_YEAR && year <= currentYear;

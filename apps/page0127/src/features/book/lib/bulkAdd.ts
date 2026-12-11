import { isValidCompletedYear } from '@/entities/book/model/completedWhen';
import { groupBySeries } from '@/entities/book/model/seriesKey';

import type { BookStatus } from '@/entities/book';
import type { ImportBookPayload } from '@/features/book-import/model/types';

/**
 * 검색 결과에서 여러 권을 골라 한 번에 담기 (2026-12-11 HJ A안).
 *
 * 왜: 운영 회원이 『나루토』 35권을 검색 → 추가 → 등록을 35번 반복했고, 완독일(기본 오늘)을
 * 다 담은 뒤 권마다 다시 고쳤다. 고른 책들은 기존 일괄 등록 API(/api/books/import)로 보낸다 —
 * 서버가 ISBN 으로 책 정보를 다시 받고, 이미 서재에 있는 책은 건너뛴다.
 */

type SelectableBook = {
  isbn: string;
  title: string;
  author: string | null;
  providerItemId?: string | null;
};

/**
 * 선택 토글. 선택은 "지금 보이는 목록"과 따로 Map 으로 들고 있어야 쪽을 넘겨도 남는다.
 * 새 Map 을 돌려준다 — React state 는 같은 참조면 다시 그리지 않는다.
 */
export const toggleSelected = <T extends SelectableBook>(
  selected: Map<string, T>,
  book: T
): Map<string, T> => {
  const next = new Map(selected);
  if (next.has(book.isbn)) next.delete(book.isbn);
  else next.set(book.isbn, book);
  return next;
};

/**
 * "이 시리즈 모두 선택" 후보 — 보이는 결과 중 같은 시리즈(seriesKey)가 2권 이상인 묶음.
 * 이미 서재에 있는 권은 뺀다(담아도 서버가 건너뛸 책이라 선택해 봐야 헷갈린다).
 */
export const seriesOffers = <T extends SelectableBook>(
  books: T[],
  owned: Set<string>
) =>
  groupBySeries(
    books.filter(
      (b) =>
        !owned.has(b.isbn) && !(b.providerItemId && owned.has(b.providerItemId))
    )
  ).filter((group) => group.books.length >= 2);

/** 한꺼번에 고르는 완독일 — 등록 폼의 날짜 / 연도만 / 모름과 같은 세 가지 */
export type BulkCompletion =
  | { mode: 'date'; date: string }
  | { mode: 'year'; year: number }
  | { mode: 'unknown' };

export const completionFields = (
  status: BookStatus,
  completion: BulkCompletion,
  today: string
): Pick<ImportBookPayload, 'completed_date' | 'completed_year'> => {
  // 읽는 중인 책에 완독일이 붙으면 그해 책장에 잡힌다
  if (status !== 'completed')
    return { completed_date: null, completed_year: null };
  switch (completion.mode) {
    case 'date':
      // 등록 폼과 같은 규칙 — 비우면 오늘
      return { completed_date: completion.date || today, completed_year: null };
    case 'year':
      return { completed_date: null, completed_year: completion.year };
    case 'unknown':
      return { completed_date: null, completed_year: null };
  }
};

export type BulkOptions = {
  status: BookStatus;
  completion: BulkCompletion;
  isPublic: boolean;
};

/** 고른 책들 → 일괄 등록 API 모양. 별점·한줄평처럼 책마다 다른 칸은 비운다 */
export const toBulkPayload = (
  books: SelectableBook[],
  options: BulkOptions,
  spineOk: (book: SelectableBook) => boolean,
  today: string
): ImportBookPayload[] =>
  books.map((book) => ({
    isbn: book.isbn,
    status: options.status,
    is_public: options.isPublic,
    start_date: null,
    ...completionFields(options.status, options.completion, today),
    rating: null,
    one_line_review: null,
    personal_memo: null,
    tags: null,
    is_life_book: false,
    spine_ok: spineOk(book),
  }));

/**
 * CSV 일괄 등록: 파일에 날짜도 연도도 없는 완독 책만 고른 완독일로 채운다.
 * 파일에 적힌 값은 그대로 둔다. '모름'이면 예전과 똑같다(둘 다 null).
 */
export const fillMissingCompletion = (
  payload: ImportBookPayload[],
  completion: BulkCompletion,
  today: string
): ImportBookPayload[] =>
  payload.map((item) =>
    item.status === 'completed' &&
    item.completed_date === null &&
    item.completed_year === null
      ? { ...item, ...completionFields('completed', completion, today) }
      : item
  );

/** 화면 입력칸 값(연도는 문자열) */
export type BulkCompletionDraft = {
  mode: BulkCompletion['mode'];
  date: string;
  year: string;
};

/** 입력칸 값 → 완독일 선택. 연도가 잘못됐으면 null(담기 버튼을 막는다) */
export const parseBulkCompletion = (
  draft: BulkCompletionDraft,
  today: string
): BulkCompletion | null => {
  switch (draft.mode) {
    case 'date':
      return { mode: 'date', date: draft.date };
    case 'unknown':
      return { mode: 'unknown' };
    case 'year': {
      const year = Number(draft.year);
      return draft.year && isValidCompletedYear(year, Number(today.slice(0, 4)))
        ? { mode: 'year', year }
        : null;
    }
  }
};

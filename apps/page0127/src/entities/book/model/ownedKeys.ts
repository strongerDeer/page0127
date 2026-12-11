import { quotePostgrestValue } from '@/shared/lib/postgrestFilter';

/**
 * "이미 서재에 있는 책인가" 판별.
 *
 * isbn 만 보면 안 된다 — `books.isbn` 에 ISBN10·K코드가 섞여 있어서, 검색(ISBN13)으로
 * 다시 찾은 같은 책을 못 알아본다. 상품번호가 같아도 같은 책으로 본다(2026-09-29 쌍둥이 행).
 */
type OwnedRow = { isbn: string | null; provider_item_id: string | null };
type BookKey = { isbn: string; providerItemId?: string | null };

/** 서재 행들 → isbn·상품번호 키 모음 */
export const toOwnedKeySet = (rows: OwnedRow[]): Set<string> =>
  new Set(
    rows.flatMap((row) =>
      [row.isbn, row.provider_item_id].filter((v): v is string => !!v)
    )
  );

export const isOwnedBook = (book: BookKey, owned: Set<string>): boolean =>
  owned.has(book.isbn) ||
  (!!book.providerItemId && owned.has(book.providerItemId));

/**
 * 고른 책들이 서재에 있는지 한 번에 찾는 `.or()` 조건.
 * 값은 quotePostgrestValue 로 감싼다 — 쉼표·괄호로 조건을 덧붙이지 못하게(필터 주입 방지).
 */
export const buildOwnedFilter = (books: BookKey[]): string | null => {
  if (books.length === 0) return null;
  const isbns = books.map((b) => quotePostgrestValue(b.isbn));
  const ids = books.flatMap((b) =>
    b.providerItemId ? [quotePostgrestValue(b.providerItemId)] : []
  );
  const filters = [`isbn.in.(${isbns.join(',')})`];
  if (ids.length) filters.push(`provider_item_id.in.(${ids.join(',')})`);
  return filters.join(',');
};

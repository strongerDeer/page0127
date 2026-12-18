import { withShelfBookListDiagnostics } from '@/shared/config/supabase/requestDiagnostics';
import { createClient } from '@/shared/config/supabase/server';

import { isTopRated } from '@/entities/book/model/rating';
import { shelfHeightMm } from '@/entities/book/model/shelfHeight';

import { getShelfBookDimensions } from '@/features/growing-library/api/getShelfBookDimensions';

import { LIBRARY_BOOK_COLUMNS } from '../model/libraryBookColumns';
import { getShelfCoverAspects } from './getShelfCoverAspects';

import type { Book } from '@/entities/book';

import 'server-only';

/**
 * Supabase API 가 한 번에 돌려주는 최대 행 수(max_rows). 넘으면 **에러 없이 잘린다.**
 * 그래서 이 크기씩 끊어서 끝까지 받는다.
 */
const BOOKS_PAGE_SIZE = 1000;

// 카탈로그에 판형이 없는 판본의 서재 표시용 값. 카탈로그에 값이 생기면 그 값을 쓴다.
// 예스24 품목정보: 상품 32696588(128×188mm), 37300128(134×195mm).
const verifiedShelfFormats = new Map([
  ['9791130609966', { width_mm: 128, height_mm: 188 }],
  ['9788936434267', { width_mm: 134, height_mm: 195 }],
]);

// 카탈로그에 두께가 누락된 판본. 예스24의 ISBN별 품목정보에서 확인한 값(mm).
// 상품 176787, 66754547, 68798451, 17735828.
const verifiedSpineThickness = new Map([
  ['9788937460449', 20],
  ['9791188248674', 30],
  ['9791187165460', 15],
  ['9788966261192', 12],
]);

/**
 * 서재 책 목록 조회 — 소유자면 전체(공개+보관), 방문자면 공개된 것만(publicOnly)
 *
 * 조회 실패는 null, 조회에 성공한 빈 서재는 빈 배열로 반환한다.
 *
 * 예전에는 한 번에 받았다. 1,000권을 넘는 서재는 1,001권째부터 책장·통계·달력에서
 * 말없이 빠졌다(2026-11-20 1만 권 실험에서 발견). 지금은 1,000권씩 이어 받는다.
 *
 * 정렬에 id 를 덧붙이는 이유: 같은 완독일 책이 여러 권이면 순서가 매번 달라질 수 있고,
 * 그러면 쪽 경계에서 같은 책이 두 번 오거나 한 권이 빠진다. 끝까지 같은 순서여야 나눠 받을 수 있다.
 */
const readLibraryBooks = async (
  userId: string,
  publicOnly: boolean,
  includeShelfHeights: boolean
): Promise<Book[] | null> => {
  const supabase = await createClient();
  const books: Book[] = [];

  for (let from = 0; ; from += BOOKS_PAGE_SIZE) {
    let query = supabase
      .from('books')
      // 화면이 안 쓰는 칸은 빼서 받는다 — Book 의 일부지만 서재 화면에선 Book 으로 다룬다
      .select(LIBRARY_BOOK_COLUMNS)
      .eq('user_id', userId)
      // Postgres 는 DESC 면 NULL 을 맨 앞에 둔다 → 날짜 모르는 책은 뒤로(NULLS LAST).
      // 화면 순서는 DashboardBookList 가 compareCompleted 로 다시 세운다
      .order('completed_date', { ascending: false, nullsFirst: false })
      .order('id', { ascending: true })
      .range(from, from + BOOKS_PAGE_SIZE - 1);

    if (publicOnly) {
      query = query.eq('is_public', true);
    }

    const { data, error } = await withShelfBookListDiagnostics(
      async () => query
    );

    if (error) {
      console.error('책 목록 조회 실패:', error.message);
      return null;
    }

    books.push(...((data ?? []) as unknown as Book[]));
    if (!data || data.length < BOOKS_PAGE_SIZE) break;
  }

  // 방문자용 압축에서 출판사가 빠지기 전에 시리즈를 판별한다.
  if (!includeShelfHeights) return books;
  const visible = books.filter((book) => book.is_public && !book.is_masked);
  const [dimensions, coverAspects] = await Promise.all([
    getShelfBookDimensions(supabase, visible),
    getShelfCoverAspects(visible),
  ]);

  for (const book of visible) {
    const size = dimensions.get(book.isbn);
    if (!(book.thickness_mm && book.thickness_mm > 0)) {
      book.thickness_mm =
        (size?.thickness_mm && size.thickness_mm > 0
          ? size.thickness_mm
          : verifiedSpineThickness.get(book.isbn)) ?? null;
    }
    const verified = verifiedShelfFormats.get(book.isbn);
    const width = size?.width_mm ?? verified?.width_mm;
    const height = size?.height_mm ?? verified?.height_mm;
    book.shelf_height_mm = shelfHeightMm({
      width_mm: width ?? null,
      height_mm: height ?? null,
    });
    if (isTopRated(book.rating, book.is_life_book)) {
      book.shelf_cover_aspect =
        coverAspects.get(book.id) ??
        (width && height && width > 0 && height > 0
          ? width / height
          : undefined);
    }
  }
  return books;
};

export const getLibraryBooksOrNull = (userId: string, publicOnly: boolean) =>
  readLibraryBooks(userId, publicOnly, true);

/** 빈 배열로 대체하는 기존 서재 미리보기·자라는 서재용 조회. */
export const getLibraryBooks = async (
  userId: string,
  publicOnly: boolean
): Promise<Book[]> => (await readLibraryBooks(userId, publicOnly, false)) ?? [];

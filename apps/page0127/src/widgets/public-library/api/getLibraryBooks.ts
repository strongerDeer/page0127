import { withShelfBookListDiagnostics } from '@/shared/config/supabase/requestDiagnostics';
import { createClient } from '@/shared/config/supabase/server';

import { isTopRated } from '@/entities/book/model/rating';
import { positive } from '@/entities/book/model/shelfDimensions';
import { displayHeightMm } from '@/entities/book/model/shelfHeight';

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
  let includeCatalogSeries = includeShelfHeights;

  const readPage = (from: number) => {
    let query = supabase
      .from('books')
      // 화면이 안 쓰는 칸은 빼서 받는다 — Book 의 일부지만 서재 화면에선 Book 으로 다룬다
      .select(
        includeCatalogSeries
          ? LIBRARY_BOOK_COLUMNS +
              ',catalog_series:reading_catalog_series(series_name,series_publisher,series_volume,series_provider_id)'
          : LIBRARY_BOOK_COLUMNS
      )
      .eq('user_id', userId)
      // Postgres 는 DESC 면 NULL 을 맨 앞에 둔다 → 날짜 모르는 책은 뒤로(NULLS LAST).
      // 화면 순서는 DashboardBookList 가 compareCompleted 로 다시 세운다
      .order('completed_date', { ascending: false, nullsFirst: false })
      .order('id', { ascending: true })
      .range(from, from + BOOKS_PAGE_SIZE - 1);

    if (publicOnly) {
      query = query.eq('is_public', true);
    }

    return withShelfBookListDiagnostics(async () => query);
  };

  for (let from = 0; ; from += BOOKS_PAGE_SIZE) {
    let { data, error } = await readPage(from);
    // Keep serving the shelf until PostgREST sees the new catalog relationship.
    if (includeCatalogSeries && error?.code === 'PGRST200') {
      includeCatalogSeries = false;
      ({ data, error } = await readPage(from));
    }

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
    if (!positive(book.thickness_mm)) {
      book.thickness_mm = positive(size?.thickness_mm) ?? null;
    }
    book.shelf_series_thickness_mm = size?.seriesThickness;
    const width = positive(size?.width_mm),
      height = positive(size?.height_mm);
    book.shelf_height_mm = displayHeightMm(size);
    if (isTopRated(book.rating, book.is_life_book)) {
      book.shelf_cover_aspect =
        coverAspects.get(book.id) ??
        (width && height ? width / height : undefined);
    }
  }
  return books;
};

export const getLibraryBooksOrNull = async (
  userId: string,
  publicOnly: boolean
) => {
  try {
    return await readLibraryBooks(userId, publicOnly, true);
  } catch {
    console.error('서재 책 목록 연결 실패');
    return null;
  }
};

// 자라는 서재는 판형을 별도로 조회한다. 조회 실패와 실제 빈 서재를 구분한다.
export const getLibraryBooks = async (
  userId: string,
  publicOnly: boolean
): Promise<Book[] | null> => {
  try {
    return await readLibraryBooks(userId, publicOnly, false);
  } catch {
    console.error('자라는 서재 책 목록 연결 실패');
    return null;
  }
};

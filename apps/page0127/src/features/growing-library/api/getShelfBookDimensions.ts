import {
  type ShelfSeriesBook,
  withSeriesDimensions,
} from '../model/shelfSeriesDimensions';

import type { CatalogBookDimensions } from '../model/toShelfBook';
import type { SupabaseClient } from '@supabase/supabase-js';

import 'server-only';

export async function getShelfBookDimensions(
  supabase: SupabaseClient,
  books: readonly ShelfSeriesBook[]
) {
  const isbns = [
    ...new Set(
      books.flatMap(({ isbn }) =>
        isbn && !isbn.startsWith('private-') ? [isbn] : []
      )
    ),
  ];
  const dimensions = new Map<string, CatalogBookDimensions>();

  // PostgREST URL 길이 한도를 피하려고 ISBN을 묶어 조회한다.
  for (let i = 0; i < isbns.length; i += 100) {
    const { data, error } = await supabase
      .from('global_books')
      .select('isbn,width_mm,height_mm,thickness_mm')
      .in('isbn', isbns.slice(i, i + 100));
    if (error) {
      console.error('서재 판형 조회 실패:', error.message);
      break;
    }
    for (const { isbn, ...size } of data ?? []) {
      dimensions.set(isbn, size);
    }
  }
  return withSeriesDimensions(books, dimensions);
}

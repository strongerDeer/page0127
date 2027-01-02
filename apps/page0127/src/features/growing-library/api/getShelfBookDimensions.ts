import { prepareShelfSpines } from '@/entities/book/api/prepareShelfSpines';
import { recentShelfMetadata } from '@/entities/book/api/recentShelfMetadata';

import {
  type ShelfSeriesBook,
  withSeriesDimensions,
} from '../model/shelfSeriesDimensions';

import type { CatalogBookDimensions } from '../model/toShelfBook';
import type { Book } from '@/entities/book';
import type { SupabaseClient } from '@supabase/supabase-js';

import 'server-only';

/** 치수와 사진을 병렬로 준비해 최초 렌더부터 같은 줄 배치를 사용한다. */
export async function getShelfBookDimensions(
  supabase: SupabaseClient,
  books: readonly Book[]
) {
  const [dimensions] = await Promise.all([
    readDimensions(supabase, books),
    prepareShelfSpines(books),
  ]);
  return dimensions;
}
const recent = recentShelfMetadata<CatalogBookDimensions>();

async function readDimensions(
  supabase: SupabaseClient,
  books: readonly ShelfSeriesBook[]
) {
  const requested = [
    ...new Set(
      books.flatMap(({ isbn }) =>
        isbn && !isbn.startsWith('private-') ? [isbn] : []
      )
    ),
  ];
  const dimensions = new Map<string, CatalogBookDimensions>();

  const isbns = requested.filter((isbn) => {
    const cached = recent.get(isbn);
    if (cached) dimensions.set(isbn, cached);
    return !cached;
  });

  // URL 길이를 제한하고 대형 서재에서도 모든 묶음을 한꺼번에 요청하지 않는다.
  const batchSize = 100;
  const concurrency = 4;
  const fetchBatch = async (batch: string[]) => {
    const { data, error } = await supabase
      .from('global_books')
      .select('isbn,width_mm,height_mm,thickness_mm,review_status')
      .in('isbn', batch);
    if (error) {
      console.error('서재 판형 조회 실패:', error.message);
      return false;
    }
    for (const { isbn, review_status, ...size } of data ?? []) {
      if (review_status === 'approved') recent.set(isbn, size);
      dimensions.set(isbn, size);
    }
    return true;
  };
  for (let i = 0; i < isbns.length; i += batchSize * concurrency) {
    const group = [];
    for (
      let j = i;
      j < Math.min(isbns.length, i + batchSize * concurrency);
      j += batchSize
    ) {
      group.push(fetchBatch(isbns.slice(j, j + batchSize)));
    }
    if (!(await Promise.all(group)).every(Boolean)) break;
  }
  return withSeriesDimensions(books, dimensions);
}

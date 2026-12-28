import { sortLibraryByCatalog } from '@/features/stats/model/catalogSort';

import { recentShelfBooks } from './roomGrowthLayout';
import { type CatalogBookDimensions, toShelfBook } from './toShelfBook';

import type { ShelfBook } from './shelfLayout';
import type { Book } from '@/entities/book';

/** 서버에서 일반 서재의 정렬을 사용하고 방에는 ISBN·출판사 대신 표시 순번만 보낸다. */
export const toRoomShelfBooks = (
  completed: Book[],
  dimensions: ReadonlyMap<string, CatalogBookDimensions>
): ShelfBook[] => {
  const visible = recentShelfBooks(completed).filter((book) => !book.is_masked);
  const ranks = new Map(
    sortLibraryByCatalog(visible, 'series').map(({ id }, rank) => [id, rank])
  );
  return completed.map((book) => {
    const shelf = toShelfBook(book, dimensions.get(book.isbn ?? ''));
    const rank = ranks.get(book.id);
    if (!shelf.is_masked && rank !== undefined) shelf.seriesRank = rank;
    return shelf;
  });
};

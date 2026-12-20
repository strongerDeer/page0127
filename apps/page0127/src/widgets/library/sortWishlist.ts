import { matchesLibraryBook } from '@/entities/book/model/bookSearch';

import {
  CATEGORY_SORT,
  orderByCategory,
} from '@/features/stats/model/orderByCategory';

import type { Book } from '@/entities/book';

const titleOrder = new Intl.Collator('ko', { numeric: true });

/** 완독일이 없는 위시리스트는 담은 시각으로 정렬한다. 분야 안에서도 최근에 담은 책이 먼저다. */
export const sortWishlist = (
  books: Book[],
  option: string,
  query = ''
): Book[] => {
  const term = query.trim().toLowerCase();
  const sorted = (
    term ? books.filter((book) => matchesLibraryBook(book, term)) : [...books]
  ).sort((a, b) => {
    if (option === 'title-asc') return titleOrder.compare(a.title, b.title);
    if (option === 'title-desc') return titleOrder.compare(b.title, a.title);

    const byDate = Date.parse(a.created_at) - Date.parse(b.created_at);
    return option === 'created_at-asc' ? byDate : -byDate;
  });
  return option === CATEGORY_SORT ? orderByCategory(sorted) : sorted;
};

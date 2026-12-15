import { useLocalStorage } from '@/shared/lib/hooks/useLocalStorage';

import {
  bookendCategory,
  CATEGORY_SORT,
} from '@/features/stats/model/orderByCategory';
import { BookGridItem } from '@/features/stats/ui/BookGridItem';
import {
  ShelfControls,
  useShelfViewMode,
} from '@/features/stats/ui/ShelfControls';

import { PublicBookShelf } from '@/widgets/book/ui/PublicBookShelf';

import { sortWishlist } from './sortWishlist';

import type { Book } from '@/entities/book';

type WishlistShelfProps = {
  /** 읽고 싶은(want_to_read) 책 — 연도와 무관한 전체 위시리스트 */
  books: Book[];
  /** 책 클릭 시 이동할 URL 생성 함수 */
  bookHref: (book: Book) => string;
};

export const WishlistShelf = ({ books, bookHref }: WishlistShelfProps) => {
  const [viewMode, setViewMode] = useShelfViewMode();
  const [sortOption, setSortOption] = useLocalStorage(
    'wishlist-sort-option',
    'created_at-desc'
  );

  if (books.length === 0) {
    return (
      <div className='rounded-2xl bg-card p-12 text-center'>
        <p className='text-sm text-text-body'>
          아직 읽고 싶은 책이 없어요. 마음에 드는 책을 담아보세요.
        </p>
      </div>
    );
  }

  const sortedBooks = sortWishlist(books, sortOption);

  return (
    <section>
      <div className='mb-4 flex flex-wrap items-center gap-2'>
        <h2 className='mr-auto text-lg font-medium text-text-strong max-sm:w-full'>
          읽고 싶은 책
        </h2>
        <ShelfControls
          wishlist
          viewMode={viewMode}
          onViewChange={setViewMode}
          sortOption={sortOption}
          onSortChange={setSortOption}
        />
      </div>

      {viewMode === 'shelf' ? (
        <PublicBookShelf
          books={sortedBooks}
          bookHref={bookHref}
          groupBy={sortOption === CATEGORY_SORT ? bookendCategory : undefined}
          compact
          paginate
          deferOffscreenImages
        />
      ) : (
        <div className='grid grid-cols-3 gap-4 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6'>
          {sortedBooks.map((book) => (
            <BookGridItem key={book.id} book={book} href={bookHref(book)} />
          ))}
        </div>
      )}
    </section>
  );
};

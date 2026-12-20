import { useLocalStorage } from '@/shared/lib/hooks/useLocalStorage';

import {
  bookendCategory,
  CATEGORY_SORT,
} from '@/features/stats/model/orderByCategory';
import { BookFeedGrid } from '@/features/stats/ui/BookFeedGrid';
import {
  ShelfControls,
  useShelfViewMode,
} from '@/features/stats/ui/ShelfControls';

import { PublicBookShelf } from '@/widgets/book/ui/PublicBookShelf';

import { ReadingBingo } from './bingo/ReadingBingo';
import { sortWishlist } from './sortWishlist';

import type { Book } from '@/entities/book';

type WishlistShelfProps = {
  /** 읽고 싶은(want_to_read) 책 — 연도와 무관한 전체 위시리스트 */
  books: Book[];
  bingoOwnerId?: string;
  currentYear?: number;
  library?: Book[];
  /** 책 클릭 시 이동할 URL 생성 함수 */
  bookHref: (book: Book) => string;
};

export const WishlistShelf = ({
  books,
  bookHref,
  bingoOwnerId,
  currentYear,
  library = [],
}: WishlistShelfProps) => {
  const [viewMode, setViewMode] = useShelfViewMode();
  const [sortOption, setSortOption] = useLocalStorage(
    'wishlist-sort-option',
    'created_at-desc'
  );

  const bingo = bingoOwnerId && (
    <ReadingBingo
      key={bingoOwnerId}
      owner={bingoOwnerId}
      year={currentYear}
      books={books}
      library={library}
    />
  );
  if (books.length === 0) {
    return (
      <section>
        {bingo}
        <div className='rounded-2xl bg-card p-12 text-center'>
          <p className='text-sm text-text-body'>
            {bingoOwnerId
              ? '목록이 비어 있어도 빙고를 시작할 수 있어요. 읽은 책부터 한 권씩 채워 보세요.'
              : '아직 읽고 싶은 책이 없어요. 마음에 드는 책을 담아보세요.'}
          </p>
        </div>
      </section>
    );
  }

  const sortedBooks = sortWishlist(books, sortOption);
  // 완독 서재와 마찬가지로 정렬을 바꿔도 한 책의 번호는 유지한다.
  const rankMap = new Map<string, number>();
  if (viewMode === 'feed') {
    sortWishlist(books, 'created_at-asc').forEach((book, index) =>
      rankMap.set(book.id, index + 1)
    );
  }

  return (
    <section>
      {bingo}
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
          physicalSpines
          paginate
          deferOffscreenImages
        />
      ) : (
        <BookFeedGrid
          books={sortedBooks}
          rankMap={rankMap}
          bookHref={bookHref}
        />
      )}
    </section>
  );
};

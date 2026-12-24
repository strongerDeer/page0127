import { useDeferredValue, useState } from 'react';

import { Button } from '@repo/ui';
import { Search } from 'lucide-react';

import { useLocalStorage } from '@/shared/lib/hooks/useLocalStorage';

import { LibraryLoanCheck } from '@/features/library-loan/ui/LibraryLoanCheck';
import {
  bookendCategory,
  CATEGORY_SORT,
} from '@/features/stats/model/orderByCategory';
import { BookFeedGrid } from '@/features/stats/ui/BookFeedGrid';
import { BookListFilterInput } from '@/features/stats/ui/BookListFilterInput';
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
  isOwner?: boolean;
  bingoOwnerId?: string;
  currentYear?: number;
  library?: Book[];
  /** 도서관 대출 확인 버튼 — 지금은 운영자 본인 서재에서만 */
  canCheckLibrary?: boolean;
  /** 책 클릭 시 이동할 URL 생성 함수 */
  bookHref: (book: Book) => string;
};

export const WishlistShelf = ({
  books,
  isOwner,
  bookHref,
  bingoOwnerId,
  currentYear,
  library = [],
  canCheckLibrary,
}: WishlistShelfProps) => {
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const deferred = useDeferredValue(query);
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
              ? '빈 판으로 시작해도 서재의 새 완독 기록으로 채워져요.'
              : '아직 읽고 싶은 책이 없어요. 마음에 드는 책을 담아보세요.'}
          </p>
        </div>
      </section>
    );
  }

  const sortedBooks = sortWishlist(books, sortOption, deferred);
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
        <h2 className='mr-auto text-lg font-medium text-text-strong'>
          읽고 싶은 책
          {deferred.trim() && (
            <span
              className='ml-2 font-normal text-text-body'
              aria-live='polite'
            >
              {sortedBooks.length}권
            </span>
          )}
        </h2>
        <Button
          variant='ghost'
          size='sm'
          aria-expanded={searchOpen}
          onClick={() => {
            if (searchOpen) setQuery('');
            setSearchOpen(!searchOpen);
          }}
        >
          <Search className='h-4 w-4' aria-hidden />
          <span>검색</span>
        </Button>
        <div className='flex flex-wrap items-center gap-2 max-sm:w-full max-sm:justify-end'>
          <ShelfControls
            wishlist
            viewMode={viewMode}
            onViewChange={setViewMode}
            sortOption={sortOption}
            onSortChange={setSortOption}
          />
        </div>
      </div>
      {canCheckLibrary && (
        <LibraryLoanCheck books={books} bookHref={bookHref} />
      )}
      {searchOpen && (
        <div className='mb-4 max-w-sm'>
          <BookListFilterInput
            query={query}
            onSearchChange={setQuery}
            pending={query !== deferred}
          />
        </div>
      )}
      {sortedBooks.length === 0 ? (
        <p role='status' className='py-10 text-center text-sm text-text-body'>
          검색 결과가 없어요.
        </p>
      ) : viewMode === 'shelf' ? (
        <PublicBookShelf
          isOwner={isOwner}
          books={sortedBooks}
          bookHref={bookHref}
          groupBy={sortOption === CATEGORY_SORT ? bookendCategory : undefined}
          compact
          physicalSpines
          naturalSpines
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

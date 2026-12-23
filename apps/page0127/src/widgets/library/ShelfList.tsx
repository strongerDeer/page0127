'use client';

import { bookendCategory } from '@/features/stats/model/orderByCategory';
import {
  hasActiveShelfFilter,
  type useLibraryFilters,
} from '@/features/stats/model/useLibraryFilters';
import { DashboardBookList } from '@/features/stats/ui/DashboardBookList';

import { PublicBookShelf } from '@/widgets/book/ui/PublicBookShelf';

import { NextBookSlot } from './NextBookSlot';

import type { Book, BookStats } from '@/entities/book';

type Props = {
  title: string;
  books: Book[];
  isOwner?: boolean;
  categories: BookStats['categoryReading'];
  filters: ReturnType<typeof useLibraryFilters>;
  bookHref: (book: Book) => string;
  username?: string;
  readingBooks: Book[];
  year: number | null;
  showNextSlot: boolean;
};

export const ShelfList = ({
  title,
  books,
  isOwner,
  categories,
  filters,
  bookHref,
  username,
  readingBooks,
  year,
  showNextSlot,
}: Props) => {
  return (
    <DashboardBookList
      title={title}
      books={books}
      categories={categories}
      selectedCategories={filters.selectedCategories}
      selectedRating={filters.selectedRating}
      searchQuery={filters.searchQuery}
      onCategoriesChange={filters.setCategories}
      onRemoveRatingFilter={filters.clearRating}
      onSearchChange={filters.setSearch}
      onResetAll={filters.resetAll}
      bookHref={bookHref}
      renderBooks={(filteredBooks, { groupByCategory, searchQuery }) => {
        const showExtras =
          year !== null && !hasActiveShelfFilter({ ...filters, searchQuery });
        return (
          <PublicBookShelf
            isOwner={isOwner}
            books={filteredBooks}
            username={username}
            bookHref={bookHref}
            groupBy={groupByCategory ? bookendCategory : undefined}
            compact
            physicalSpines
            naturalSpines
            paginate
            deferOffscreenImages
            readingBooks={showExtras ? readingBooks : []}
            plateLabel={year === null ? undefined : String(year)}
            trailingSlot={
              showExtras && showNextSlot ? <NextBookSlot /> : undefined
            }
          />
        );
      }}
    />
  );
};

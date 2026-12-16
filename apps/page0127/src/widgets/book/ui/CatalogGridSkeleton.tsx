import { BookListItemSkeleton } from './BookListItemSkeleton';

export const CatalogGridSkeleton = ({ count = 12 }: { count?: number }) => (
  <div
    aria-hidden='true'
    className='grid grid-cols-2 gap-x-6 gap-y-12 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-6'
  >
    {Array.from({ length: count }, (_, index) => (
      <BookListItemSkeleton key={index} />
    ))}
  </div>
);

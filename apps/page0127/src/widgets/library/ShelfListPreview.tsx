import {
  estimateShelfItemWidth,
  NARROW_SHELF_GUESS_PX,
  packShelfRows,
  SHELF_PAGE_ROWS,
  SHELF_ROW_HEIGHT,
} from '@/widgets/book/model/shelfRows';

import type { Book } from '@/entities/book';
import type { CSSProperties } from 'react';

type Props = { title: string; books: Book[]; bookHref: (book: Book) => string };

// 첫 HTML에도 공개 도서 링크를 남기고, 바로가기로 기록·취향을 볼 때
// 위쪽 책장이 완성되면서 스크롤 위치가 바뀌지 않도록 첫 단들의 높이를 잡는다.
export const ShelfListPreview = ({ title, books, bookHref }: Props) => {
  const widths = books
    .slice(0, 150)
    .map((book) => estimateShelfItemWidth(book, 'compact', true, true));
  const height = (width: number, limit: number) =>
    120 +
    Math.min(packShelfRows(widths, width, 'compact').length, limit) *
      SHELF_ROW_HEIGHT.compact;
  const style = {
    '--small-shelf':
      height(NARROW_SHELF_GUESS_PX, SHELF_PAGE_ROWS.narrow) + 'px',
    '--wide-shelf': height(1100, SHELF_PAGE_ROWS.wide) + 'px',
  } as CSSProperties;
  const visible = books
    .filter(
      (book) =>
        !book.is_masked &&
        book.is_public === true &&
        (!book.catalog_review_status ||
          book.catalog_review_status === 'approved')
    )
    .slice(0, 6);
  return (
    <div
      style={style}
      className='min-h-[var(--small-shelf)] sm:min-h-[var(--wide-shelf)]'
    >
      <h2 className='font-semibold'>{title}</h2>
      {visible.length > 0 && (
        <ul className='mt-4 grid gap-2 text-sm text-text-subtle sm:grid-cols-2'>
          {visible.map((book) => (
            <li key={book.id} className='truncate'>
              <a href={bookHref(book)}>{book.title}</a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

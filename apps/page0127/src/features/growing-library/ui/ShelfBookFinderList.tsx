import { ChevronRight } from 'lucide-react';

import { formatCompletedOn } from './bookDetailFormat';
import { RoomBookCover } from './LibraryRoomProfile';

import type { ShelfBook } from '../model/shelfLayout';

export type BookFinderMode = 'recent' | 'life';

export const BOOK_FINDER_LABEL: Record<BookFinderMode, string> = {
  recent: '최근 완독',
  life: '인생책',
};

export const ShelfBookFinderList = ({
  mode,
  books,
  canShowOnShelf,
  onSelect,
}: {
  mode: BookFinderMode;
  books: ShelfBook[];
  canShowOnShelf: (book: ShelfBook) => boolean;
  onSelect: (book: ShelfBook) => void;
}) => {
  if (books.length === 0) {
    return (
      <p className='px-5 py-6 text-sm text-text-subtle'>
        {mode === 'life'
          ? '표시된 인생책이 아직 없어요.'
          : '최근 완독 날짜를 남긴 책이 아직 없어요.'}
      </p>
    );
  }

  return (
    <>
      {mode === 'recent' && (
        <p className='px-5 pt-3 text-xs text-text-subtle'>
          이 목록은 완독일 최신순이에요. 책장이 확장되면 최근 책은 가운데,
          오래된 책은 양옆과 위에 꽂혀요.
        </p>
      )}
      <ul className='divide-y divide-line px-4 pb-2'>
        {books.map((book) => (
          <li key={book.id}>
            <button
              type='button'
              className='flex w-full cursor-pointer items-center gap-3 rounded-md px-1 py-2.5 text-left hover:bg-sunken focus-visible:outline-2 focus-visible:outline-primary'
              onClick={() => onSelect(book)}
            >
              <span className='grid w-9 shrink-0 place-items-center [&>span]:h-[50px] [&>span]:w-9'>
                <RoomBookCover book={book} />
              </span>
              <span className='min-w-0 flex-1'>
                <span className='block text-sm font-semibold wrap-anywhere'>
                  {book.title}
                </span>
                {mode === 'recent' && book.completedOn ? (
                  <time
                    dateTime={book.completedOn}
                    className='mt-0.5 block text-xs text-text-subtle'
                  >
                    {formatCompletedOn(book.completedOn)}
                  </time>
                ) : (
                  book.detail?.author && (
                    <span className='mt-0.5 block text-xs text-text-subtle'>
                      {book.detail.author}
                    </span>
                  )
                )}
              </span>
              <span className='inline-flex shrink-0 items-center gap-0.5 text-xs font-medium whitespace-nowrap text-primary'>
                {canShowOnShelf(book) ? '선반에서 보기' : '독서 기록 보기'}
                <ChevronRight size={13} aria-hidden='true' />
              </span>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
};

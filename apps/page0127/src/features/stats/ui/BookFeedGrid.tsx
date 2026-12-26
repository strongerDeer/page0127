import { useEffect, useRef, useState } from 'react';

import Link from 'next/link';

import { Button, CoverImage, StatePanel } from '@repo/ui';

import { PRIVATE_BOOK_TITLE, toCoverSource } from '@/entities/book';
import { FallbackBookCover } from '@/entities/book/ui/FallbackBookCover';

import type { Book } from '@/entities/book';

type FeedBook = Pick<
  Book,
  | 'id'
  | 'title'
  | 'author'
  | 'cover_image'
  | 'provider_item_id'
  | 'is_masked'
  | 'is_life_book'
> &
  Partial<Pick<Book, 'status'>>;

type BookFeedGridProps<T extends FeedBook> = {
  books: T[];
  /** 정렬·필터와 무관한 순번 */
  rankMap: Map<string, number>;
  bookHref: (book: T) => string | null;
  rankLabel?: string;
  batchSize?: number;
  /** 여러 권이 한 항목으로 묶일 때, 같은 카드 안에서 각각의 상세로 연결한다. */
  getEditions?: (
    book: T
  ) => readonly (FeedBook & { href: string | null; label?: string })[];
};

const cardClassName =
  'group relative flex aspect-square min-h-44 w-full flex-col overflow-hidden rounded-md border border-line-soft bg-muted';
const linkClassName =
  'transition-transform hover:-translate-y-0.5 hover:shadow-md focus-visible:outline-2 focus-visible:outline-ring';

const FeedCover = ({ book }: { book: FeedBook }) => (
  <CoverImage
    {...toCoverSource(book)}
    alt={book.title}
    fill
    sizes='(max-width: 640px) 50vw, (max-width: 768px) 33vw, 20vw'
    className='object-contain drop-shadow-md'
    fallback={
      <div className='absolute inset-x-4 inset-y-1.5 flex justify-center'>
        <div className='aspect-[20/29] h-full max-w-full'>
          <FallbackBookCover title={book.title} author={book.author} />
        </div>
      </div>
    }
  />
);

const footer = (
  <div className='shrink-0 bg-line px-2 py-1.5 text-center'>
    <p className='text-xs font-medium uppercase tracking-[0.2em] text-text-subtle'>
      page0127.
    </p>
  </div>
);

/** 번호와 표지를 회색 선반 칸에 올리는 피드형 책장. */
export const BookFeedGrid = <T extends FeedBook>({
  books,
  rankMap,
  bookHref,
  rankLabel,
  batchSize,
  getEditions,
}: BookFeedGridProps<T>) => {
  const [batches, setBatches] = useState(1);
  const [announcement, setAnnouncement] = useState('');
  const gridRef = useRef<HTMLDivElement>(null);
  const nextFocusIndex = useRef<number | null>(null);
  const shown = batchSize ? books.slice(0, batchSize * batches) : books;
  const remaining = books.length - shown.length;

  useEffect(() => {
    if (nextFocusIndex.current === null) return;
    const card = gridRef.current?.children.item(nextFocusIndex.current);
    nextFocusIndex.current = null;
    if (!(card instanceof HTMLElement)) return;

    const target = card.matches('a[href]')
      ? card
      : card.querySelector<HTMLElement>('a[href]') ?? card;
    if (target === card && !card.matches('a[href]')) {
      card.tabIndex = -1;
    }
    target.focus();
  }, [shown.length]);

  if (books.length === 0) {
    return <StatePanel message='조건에 맞는 책이 없어요.' />;
  }

  return (
    <div
      ref={gridRef}
      className='grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5'
    >
      {shown.map((book) => {
        const rank = rankMap.get(book.id);
        const numberPlate = rank !== undefined && (
          <div className='pt-3 text-center leading-none'>
            <p className='text-xs font-bold tracking-[0.2em] text-text-subtle'>
              {rankLabel ?? (book.status === 'want_to_read' ? 'WISH' : 'BOOK')}
            </p>
            <p className='text-xl font-black text-text-strong'>
              #{String(rank).padStart(3, '0')}
            </p>
          </div>
        );

        if (book.is_masked) {
          return (
            <div
              key={book.id}
              data-masked
              title={PRIVATE_BOOK_TITLE}
              className={cardClassName}
            >
              {numberPlate}
              <div className='flex min-h-0 flex-1 items-center justify-center px-6 py-2'>
                <div className='flex aspect-[20/29] h-full items-center justify-center rounded-sm bg-[#2d78db] shadow-md'>
                  <span
                    aria-hidden='true'
                    className="size-7 bg-[url('/brand/app-icon.png')] bg-contain bg-no-repeat"
                  />
                </div>
              </div>
              <div className='shrink-0 bg-line px-2 py-1.5 text-center'>
                <p className='text-xs font-medium text-text-subtle'>
                  {PRIVATE_BOOK_TITLE}
                </p>
              </div>
            </div>
          );
        }

        const editions = getEditions?.(book);
        if (editions?.length) {
          return (
            <div key={book.id} title={book.title} className={cardClassName}>
              {numberPlate}
              <div className='flex min-h-0 flex-1 gap-1 px-2 pt-1'>
                {editions.map((edition) => {
                  const className =
                    'flex min-w-0 flex-1 flex-col items-stretch';
                  if (!edition.href)
                    return (
                      <span
                        key={edition.id}
                        className='grid min-w-0 flex-1 place-items-center text-center text-xs'
                      >
                        {edition.title}
                      </span>
                    );
                  return (
                    <Link
                      key={edition.id}
                      href={edition.href}
                      prefetch={false}
                      aria-label={edition.title}
                      title={edition.title}
                      className={`${className} ${linkClassName}`}
                    >
                      <span className='relative min-h-0 flex-1'>
                        <FeedCover book={edition} />
                      </span>
                      <span className='py-0.5 text-center text-xs text-text-body'>
                        {edition.label}
                      </span>
                    </Link>
                  );
                })}
              </div>
              {footer}
            </div>
          );
        }

        const href = bookHref(book);
        if (!href) {
          return (
            <div key={book.id} title={book.title} className={cardClassName}>
              {numberPlate}
              <p className='grid flex-1 place-items-center px-3 text-center text-sm wrap-anywhere break-keep text-text-strong'>
                {book.title}
              </p>
              {footer}
            </div>
          );
        }

        return (
          <Link
            prefetch={false}
            key={book.id}
            href={href}
            title={book.title}
            className={`${cardClassName} ${linkClassName}`}
          >
            {book.is_life_book && (
              <>
                <span
                  data-life-ring
                  aria-hidden
                  className='pointer-events-none absolute inset-0 z-10 rounded-md border-2 border-[color:var(--chart-6)]'
                />
                <span className='sr-only'>인생책</span>
              </>
            )}
            {numberPlate}
            <div className='relative min-h-0 flex-1 px-6 py-2'>
              <FeedCover book={book} />
            </div>
            {footer}
          </Link>
        );
      })}
      {batchSize && (
        <span role='status' className='sr-only'>
          {announcement}
        </span>
      )}
      {batchSize && remaining > 0 && (
        <div className='col-span-full mt-3 flex justify-center'>
          <Button
            type='button'
            variant='outline'
            onClick={() => {
              const added = Math.min(remaining, batchSize);
              nextFocusIndex.current = shown.length;
              setAnnouncement(
                `${added}권을 더 표시했어요. 전체 ${books.length}권 중 ${shown.length + added}권.`
              );
              setBatches((count) => count + 1);
            }}
          >
            {Math.min(remaining, batchSize)}권 더 보기
          </Button>
        </div>
      )}
    </div>
  );
};

import Link from 'next/link';

import { BookCover, DialogContent, DialogTitle } from '@repo/ui';

import { type Book, isRated, toCoverSource } from '@/entities/book';

import type { ReactNode } from 'react';

export const RecordDialogContent = ({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) => (
  <DialogContent
    aria-describedby={undefined}
    className='flex max-h-[85dvh] flex-col gap-0 overflow-hidden rounded-2xl bg-card p-0'
  >
    <DialogTitle className='border-b border-line-soft py-4 pl-5 pr-12 text-base font-bold text-text-strong'>
      {title}
    </DialogTitle>
    <div className='min-h-0 overflow-y-auto overscroll-contain px-5 py-2'>
      {children}
    </div>
  </DialogContent>
);

type RecordBooksProps = {
  books: Book[];
  bookHref: (book: Book) => string;
  preview?: 'month' | 'day';
};

export const RecordBooks = ({ books, bookHref, preview }: RecordBooksProps) => (
  <ul className='divide-y divide-line-soft'>
    {books.map((book) => {
      const date = book.completed_date;
      const when =
        preview === 'day' || !date
          ? null
          : preview === 'month'
            ? Number(date.slice(-2)) + '일'
            : date.replaceAll('-', '.');
      const rating =
        !book.is_masked && isRated(book.rating)
          ? book.is_life_book
            ? '인생책'
            : book.rating + '점'
          : null;
      const right = [when, rating].filter(Boolean).join(' · ');
      if (book.is_masked) {
        return (
          <li
            key={book.id}
            className='flex items-center justify-between gap-3 py-3'
          >
            <span className='text-sm font-medium text-text-strong'>
              {book.title}
            </span>
            {right && <span className='text-xs text-text-subtle'>{right}</span>}
          </li>
        );
      }
      return (
        <li key={book.id}>
          <Link
            // 목록 링크는 미리 불러오지 않는다 (Vercel CPU — 00_docs 남은 작업 참고)
            prefetch={false}
            href={bookHref(book)}
            className='flex items-center gap-3 py-3 hover:text-primary'
          >
            <BookCover
              {...toCoverSource(book)}
              title={book.title}
              decorative
              size='xs'
              small
            />
            <span className='min-w-0 flex-1'>
              <span
                className={
                  preview
                    ? 'block truncate text-sm font-medium text-text-strong'
                    : 'block break-keep text-sm font-semibold text-text-strong [overflow-wrap:anywhere]'
                }
              >
                {book.title}
              </span>
              <span className='block truncate text-sm text-text-subtle'>
                {book.author}
              </span>
              {!preview && (
                <span className='mt-1 block break-keep text-xs text-text-subtle'>
                  {[
                    right,
                    book.read_count > 1 && book.read_count + '회독',
                    !book.is_public && '비공개',
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
              )}
              {preview !== 'month' && book.one_line_review && (
                <span className='mt-1 line-clamp-2 block break-keep text-sm text-text-body'>
                  “{book.one_line_review}”
                </span>
              )}
            </span>
            {preview && !book.is_public && (
              <span className='text-xs text-text-subtle'>비공개</span>
            )}
            {preview && right && (
              <span className='shrink-0 text-right text-xs font-medium text-text-body'>
                {right}
              </span>
            )}
          </Link>
        </li>
      );
    })}
  </ul>
);

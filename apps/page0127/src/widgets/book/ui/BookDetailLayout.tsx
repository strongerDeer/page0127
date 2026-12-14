import { BookCover } from '@repo/ui';
import {
  ArrowLeft,
  BookOpenText,
  Building2,
  CalendarDays,
  Shapes,
  Star,
} from 'lucide-react';

import { IntentPrefetchLink } from '@/shared/ui/IntentPrefetchLink';

import { isRated, RATING_MAX, toCoverSource } from '@/entities/book';
import { formatBookCategory } from '@/entities/book/model/bookFacts';
import { stripSubtitle } from '@/entities/book/model/bookMetaTitle';
import { BookSourceCredit } from '@/entities/book/ui/BookSourceCredit';
import { FallbackBookCover } from '@/entities/book/ui/FallbackBookCover';

import { DETAIL_COVER_SIZES } from './detailCover';

import type { Book } from '@/entities/book';
import type { BookStats } from '@/entities/book/model/bookStats';
import type { ReactNode } from 'react';

import styles from './BookDetailLayout.module.css';

type CoverBook = Pick<
  Book,
  'title' | 'author' | 'cover_image' | 'provider_item_id'
>;
type TitleBook = Pick<
  Book,
  | 'title'
  | 'sub_title'
  | 'author'
  | 'publisher'
  | 'pub_date'
  | 'category'
  | 'source'
  | 'provider_item_id'
  | 'isbn'
>;

export const BookDetailBackLink = ({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) => (
  <IntentPrefetchLink
    href={href}
    className='inline-flex items-center gap-1 text-sm text-text-subtle transition-colors hover:text-text-strong'
  >
    <ArrowLeft aria-hidden='true' className='size-4' />
    {children}
  </IntentPrefetchLink>
);

export const BookDetailLayout = ({
  book,
  pageCount,
  readers,
  children,
}: {
  book: CoverBook & TitleBook;
  pageCount: number | null;
  readers?: ReactNode;
  children: ReactNode;
}) => (
  <div className='grid gap-y-3 md:grid-cols-[200px_minmax(0,1fr)] md:grid-rows-[auto_1fr] md:gap-x-8 md:gap-y-4'>
    <BookDetailTitle book={book} />
    {/* 모바일에서 표지와 리더 다섯 명·더 보기(204px)가 차지할 높이를 미리 잡는다. */}
    <div
      className={`${styles.coverGroup} mx-auto grid min-h-[12.75rem] w-full max-w-[19rem] min-w-0 items-center md:col-start-1 md:row-span-2 md:row-start-1 md:block md:min-h-0 md:max-w-none`}
    >
      {/* 모바일에서는 srcset의 고유 크기 대신 예약한 슬롯에 원본 비율로 맞춘다. */}
      <BookCover
        {...toCoverSource(book)}
        title={book.title}
        fallback={
          <span aria-hidden='true' className='absolute inset-0'>
            <FallbackBookCover title={book.title} author={book.author} />
          </span>
        }
        size='full'
        className={`${styles.coverFrame} relative col-start-2 row-start-1 mx-auto w-[200px] max-w-full md:w-full md:[&:has(>img)]:aspect-auto md:[&>img]:h-auto md:[&>img]:w-full md:[&>img]:max-w-full`}
        sizes={DETAIL_COVER_SIZES}
        priority
        large
        alt={`${stripSubtitle(book.title)} 표지`}
      />
      {readers}
    </div>
    <div className='@container/book-details min-w-0 space-y-6 md:col-start-2 md:row-start-2'>
      <BookDetailFacts book={book} pageCount={pageCount} />
      {children}
    </div>
  </div>
);

const BookDetailTitle = ({ book }: { book: TitleBook }) => (
  <header className='grid min-w-0 md:col-start-2 md:row-start-1'>
    <BookSourceCredit
      source={book.source}
      providerItemId={book.provider_item_id}
      isbn={book.isbn}
      className='mb-1 justify-self-end text-right text-xs text-text-subtle'
    />
    <h1 className='heading-1 min-w-0 wrap-anywhere'>{book.title}</h1>
    {book.sub_title && (
      <p className='mt-1 wrap-anywhere text-sm text-text-subtle'>
        {book.sub_title}
      </p>
    )}
    <p className='mt-2 wrap-anywhere text-text-body'>{book.author}</p>
  </header>
);

const BookDetailFacts = ({
  book,
  pageCount,
}: {
  book: TitleBook;
  pageCount: number | null;
}) => {
  const category = formatBookCategory(book.category);
  const primaryCategory = formatBookCategory(book.category, 1);
  const facts = [
    {
      label: '분야',
      value:
        category === primaryCategory ? (
          category
        ) : (
          <>
            <span className='md:hidden'>{primaryCategory}</span>
            <span className='hidden md:inline'>{category}</span>
          </>
        ),
      Icon: Shapes,
    },
    { label: '출판사', value: book.publisher, Icon: Building2 },
    { label: '출간일', value: book.pub_date, Icon: CalendarDays },
    {
      label: '분량',
      Icon: BookOpenText,
      value: pageCount ? `${pageCount.toLocaleString('ko-KR')}쪽` : null,
    },
  ].filter(({ value }) => value);

  if (!facts.length) return null;

  return (
    <dl className='grid w-full grid-cols-2 gap-x-3 gap-y-2 rounded-xl border border-line-soft bg-sunken/60 px-3 py-2.5 @max-[18rem]/book-details:px-2.5 md:gap-x-5 md:gap-y-2.5 md:px-4 md:py-3 md:@min-[34rem]/book-details:grid-cols-4'>
      {facts.map(({ label, value, Icon }) => (
        <div key={label} className='min-w-0'>
          <dt className='sr-only text-xs text-text-subtle md:not-sr-only'>
            {label}
          </dt>
          <dd className='flex items-start gap-2 text-sm font-medium wrap-anywhere text-text-body md:mt-0.5 md:block @max-[18rem]/book-details:gap-1 @max-[18rem]/book-details:text-xs'>
            <Icon
              aria-hidden='true'
              className='mt-0.5 size-4 shrink-0 text-text-subtle md:hidden @max-[18rem]/book-details:size-3.5'
            />
            <span className='min-w-0'>{value}</span>
          </dd>
        </div>
      ))}
    </dl>
  );
};

export type BookPublicStatsData = Pick<
  BookStats,
  'avgRating' | 'ratingCount' | 'completedCount'
>;

export const BookPublicStats = ({ stats }: { stats: BookPublicStatsData }) => (
  <p className='mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm'>
    {stats.ratingCount > 0 ? (
      <span className='flex items-center gap-1 font-medium text-text-strong'>
        <span className='font-normal text-text-subtle'>공개 평균 별점</span>
        <Star aria-hidden='true' className='size-4 fill-chart-4 text-chart-4' />
        {stats.avgRating.toFixed(1)}
        <span className='font-normal text-text-subtle'>
          / {RATING_MAX} ({stats.ratingCount})
        </span>
      </span>
    ) : (
      <span className='flex items-center gap-1 text-text-subtle'>
        <Star aria-hidden='true' className='size-4 text-line' />
        아직 별점이 없어요
      </span>
    )}
    <span aria-hidden='true' className='text-text-subtle'>
      ·
    </span>
    <span className='text-text-subtle'>
      <b className='font-medium text-text-strong'>{stats.completedCount}</b>명이
      완독
    </span>
  </p>
);

export const BookRecordRating = ({
  rating,
  label,
}: {
  rating: number | null;
  label: string;
}) => {
  if (!isRated(rating)) return null;

  return (
    <span className='inline-flex flex-wrap items-center gap-x-1.5 text-sm'>
      <span className='text-text-subtle'>{label}</span>
      <Star aria-hidden='true' className='size-4 fill-chart-4 text-chart-4' />
      <span className='font-semibold tabular-nums text-text-strong'>
        {rating}
      </span>
      <span className='text-text-subtle'>/ {RATING_MAX}</span>
    </span>
  );
};

import Link from 'next/link';

import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  ReadCountBadge,
} from '@repo/ui';
import { Globe, Lock } from 'lucide-react';

import { RECORD_SURFACE_CLASS } from '@/shared/ui/recordSurface';

import { formatCompletedWhen } from '@/entities/book';
import { getReadingDurationDays } from '@/entities/book/model/bookFacts';

import { REVIEW_LABELS } from '@/features/book-review/model/review';

import {
  BookDetailLayout,
  BookPublicStats,
  BookRecordRating,
} from './BookDetailLayout';
import { BookInfoLinkCard } from './BookInfoLinkCard';
import { BookPublisherDetails } from './BookPublisherDetails';
import { BookStreamSection } from './BookStreamSection';

import type { BookPublicStatsData } from './BookDetailLayout';
import type { Book } from '@/entities/book';

const STATUS_TEXT: Record<Book['status'], string> = {
  completed: '완독',
  reading: '읽는 중',
  want_to_read: '읽고 싶은 책',
};

type BookDetailContentProps = {
  book: Book;
  recordOwnerName: string;
  /**
   * 소유자 본인이 보는 화면인지.
   * true일 때만 '나만의 메모'와 공개/비공개 배지를 노출한다.
   * (공개 서재 방문자에게는 사적 메모와 공개 여부를 감춘다)
   */
  isOwner?: boolean;
  /**
   * 이 기록이 몇 회독인지. 저장된 `book.read_count` 는 등록 시점에 정해져
   * 재독을 놓친 경우 1 로 남으므로, 회독 목록에서 센 번호를 받아 쓴다
   * (entities/book/model/numberReadings.ts). 없으면 저장값으로 떨어진다.
   */
  readCount?: number;
  publicStats: BookPublicStatsData | null;
  recordActions?: React.ReactNode;
  bookActions?: React.ReactNode;
  tocFallback?: React.ReactNode;
  /**
   * 주인에게만 넣는 "내가 모은 문장" 칸. 문장 조회는 페이지가 주인일 때만 하고
   * 여기는 자리만 내준다 — 공개 상세와 같이 쓰는 위젯이 사적 데이터를 직접 읽지 않게.
   */
  quotesSlot?: React.ReactNode;
  followingReadersSlot?: React.ReactNode;
  /** 공용 도서 상세로 가는 링크. */
  bookInfoHref?: string;
  children?: React.ReactNode;
};

/**
 * 도서 상세 표시 본문 (Server Component)
 *
 * 서재 책 상세(/[username]/[bookId])의 소유자·방문자 화면이 공유한다.
 * 개인 기록은 공용 도서 상세와 같은 레이아웃의 본문에 놓는다.
 */
export const BookDetailContent = ({
  book,
  recordOwnerName,
  isOwner = false,
  readCount = book.read_count,
  publicStats,
  recordActions,
  bookActions,
  tocFallback,
  quotesSlot,
  followingReadersSlot,
  bookInfoHref,
  children,
}: BookDetailContentProps) => {
  const completedWhen =
    book.status === 'completed' ? formatCompletedWhen(book) : null;
  const startDate = book.start_date;
  const completedDate =
    book.status === 'completed' ? book.completed_date : null;
  const duration =
    startDate && completedDate
      ? getReadingDurationDays(startDate, completedDate)
      : null;
  const review = book.one_line_review?.trim();
  const hasReadingDates = Boolean(startDate || completedWhen);
  const completedOnStartDate = duration === 1;

  return (
    <BookDetailLayout
      book={book}
      pageCount={book.page_count}
      readers={followingReadersSlot}
    >
      {bookActions}

      <section
        aria-labelledby='library-book-record'
        className={`space-y-3 rounded-xl border p-4 sm:p-5 ${RECORD_SURFACE_CLASS}`}
      >
        <h2 id='library-book-record' className='font-semibold text-text-strong'>
          {isOwner ? '내 독서 기록' : `${recordOwnerName}님의 독서 기록`}
        </h2>

        <div className='flex flex-wrap items-center gap-x-3 gap-y-2'>
          <BookRecordRating
            rating={book.rating}
            label={isOwner ? '내 별점' : '서재 주인의 별점'}
          />

          <span
            className={`inline-block whitespace-nowrap rounded-full px-3 py-1 text-sm font-medium ${
              book.status === 'completed'
                ? 'bg-chart-3/15 text-accent-foreground'
                : book.status === 'reading'
                  ? 'bg-accent text-accent-foreground'
                  : 'bg-muted text-muted-foreground'
            }`}
          >
            {STATUS_TEXT[book.status]}
          </span>

          <ReadCountBadge readCount={readCount} />

          {book.is_life_book && (
            <span className='rounded-full border border-primary/20 px-3 py-1 text-sm font-medium text-primary'>
              인생책
            </span>
          )}

          {/* 공개/비공개 배지는 소유자에게만 의미 있다 */}
          {isOwner && (
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border border-line px-3 py-1 text-sm ${
                book.is_public ? 'text-text-body' : 'text-text-subtle'
              }`}
            >
              {book.is_public ? (
                <Globe className='h-3.5 w-3.5' />
              ) : (
                <Lock className='h-3.5 w-3.5' />
              )}
              {book.is_public ? '공개' : '비공개'}
            </span>
          )}
        </div>

        {hasReadingDates && (
          <dl className='space-y-1 text-sm'>
            {completedWhen && (
              <div className='flex flex-wrap items-baseline gap-x-3 gap-y-0.5'>
                <dt className='text-text-subtle'>
                  {completedDate ? '완독한 날' : '완독한 해'}
                </dt>
                <dd className='flex flex-wrap items-baseline gap-x-2 font-medium text-text-strong'>
                  {completedDate ? (
                    <time dateTime={completedDate}>{completedWhen}</time>
                  ) : (
                    completedWhen
                  )}
                  {completedOnStartDate && (
                    <span className='font-normal text-text-subtle'>
                      · 1일 걸림
                    </span>
                  )}
                </dd>
              </div>
            )}
            {startDate && !completedOnStartDate && (
              <div className='flex flex-wrap items-baseline gap-x-3 gap-y-0.5'>
                <dt className='text-text-subtle'>
                  {duration === null ? '읽기 시작한 날' : '읽은 기간'}
                </dt>
                <dd className='flex flex-wrap items-baseline gap-x-2 text-text-body'>
                  {completedDate && duration !== null ? (
                    <>
                      <span className='inline-flex flex-wrap gap-x-1'>
                        <time dateTime={startDate}>{startDate}</time>
                        {' ~ '}
                        <time dateTime={completedDate}>{completedDate}</time>
                      </span>
                      <span className='font-medium text-text-strong'>
                        {duration}일 걸림
                      </span>
                    </>
                  ) : (
                    <time dateTime={startDate}>{startDate}</time>
                  )}
                </dd>
              </div>
            )}
          </dl>
        )}

        {review && (
          <div className='min-w-0 space-y-1 border-t border-primary/15 pt-3'>
            <h3 className='text-sm font-medium text-text-subtle'>
              {isOwner ? '내 한줄평' : '한줄평'}
            </h3>
            <blockquote className='whitespace-pre-wrap wrap-anywhere leading-relaxed text-foreground'>
              {review}
            </blockquote>
          </div>
        )}

        {recordActions && (
          <div className='border-t border-primary/15 pt-3'>{recordActions}</div>
        )}
      </section>

      {isOwner &&
        book.catalog_review_status &&
        book.catalog_review_status !== 'approved' && (
          <p className='rounded-lg bg-sunken p-3 text-sm'>
            {REVIEW_LABELS[book.catalog_review_status]} · 승인 전에는 나에게만
            보여요.{' '}
            <Link href='/books/requests' className='text-primary underline'>
              내 등록 요청 확인
            </Link>
          </p>
        )}

      {book.tags && book.tags.length > 0 && (
        <div className='flex flex-wrap gap-2'>
          {book.tags.map((tag) => (
            <span
              key={tag}
              className='rounded-full bg-muted px-3 py-1 text-sm text-muted-foreground'
            >
              #{tag}
            </span>
          ))}
        </div>
      )}
      {/* 나만의 메모는 사적 기록 → 소유자에게만 보여준다 */}
      {isOwner && book.personal_memo && (
        <Card className={`mt-6 ${RECORD_SURFACE_CLASS}`}>
          <CardHeader>
            <CardTitle>나만의 메모</CardTitle>
          </CardHeader>
          <CardContent>
            <p className='whitespace-pre-wrap text-foreground'>
              {book.personal_memo}
            </p>
          </CardContent>
        </Card>
      )}

      {quotesSlot}

      <BookStreamSection
        bookId={book.id}
        rating={book.rating}
        isLifeBook={book.is_life_book}
      />

      {bookInfoHref ? (
        <BookInfoLinkCard href={bookInfoHref} stats={publicStats} />
      ) : (
        publicStats && <BookPublicStats stats={publicStats} />
      )}

      <BookPublisherDetails description={book.description} toc={book.toc} />
      {tocFallback}

      {children}
    </BookDetailLayout>
  );
};

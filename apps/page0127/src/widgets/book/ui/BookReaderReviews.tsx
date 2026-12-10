import { ArrowUpRight, Star } from 'lucide-react';

import { YES24_RATING_MAX } from '@/shared/types/yes24';

import { RATING_MAX } from '@/entities/book';

import { BookReviewWriteCta } from './BookReviewWriteCta';

import type { GlobalBook } from '@/entities/book';
import type { BookStats } from '@/entities/book/model/bookStats';
import type { PublicReview } from '@/entities/book/model/publicReviews';
import type { Yes24Rating } from '@/shared/types/yes24';
import type { ReactNode } from 'react';

type RatingStats = Pick<
  BookStats,
  'avgRating' | 'ratingCount' | 'ratingDistribution' | 'completedCount'
> & {
  lifeBookCount: number;
  typicalDays?: number | null;
};

/** 처음 펼쳐 두는 한 줄평 수 — 나머지는 "더 보기"로 접는다(접혀도 HTML 에는 있어 검색엔진이 읽는다) */
const VISIBLE_REVIEWS = 5;

const ReviewItem = ({ item }: { item: PublicReview }) => {
  const meta = [
    item.rating !== null ? `★${item.rating}` : null,
    item.readCount >= 2
      ? `${item.readCount}회독`
      : item.completedYear !== null
        ? `${item.completedYear} 완독`
        : null,
    '한 리더',
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <li className='rounded-xl bg-sunken px-4 py-3'>
      <blockquote className='leading-relaxed whitespace-pre-wrap wrap-anywhere break-keep text-text-strong'>
        &ldquo;{item.review}&rdquo;
      </blockquote>
      <p className='mt-1.5 text-xs text-text-subtle'>{meta}</p>
    </li>
  );
};

export const Yes24RatingLine = ({
  rating,
  separated = false,
}: {
  rating: Yes24Rating;
  separated?: boolean;
}) => (
  <div className={separated ? 'mt-3 border-t border-line pt-2.5' : undefined}>
    <a
      href={rating.href}
      target='_blank'
      rel='noopener noreferrer'
      className='inline-flex flex-wrap items-center gap-x-1.5 text-sm text-text-subtle hover:underline'
    >
      <span>YES24 평점</span>
      <strong className='font-semibold tabular-nums text-text-strong'>
        {rating.score.toFixed(1)}
      </strong>
      <span>/ {YES24_RATING_MAX}</span>
      <ArrowUpRight aria-hidden='true' className='size-3.5' />
    </a>
  </div>
);

/** 각 막대 길이는 전체 별점 중 해당 점수가 차지하는 비율이다. */
export const BookRatingSummary = ({
  avgRating,
  ratingCount,
  ratingDistribution,
  completedCount,
  lifeBookCount,
  typicalDays = null,
  yes24Rating,
  yes24RatingSlot,
}: RatingStats & {
  yes24Rating?: Yes24Rating | null;
  yes24RatingSlot?: ReactNode;
}) => {
  const hasRatings = ratingCount > 0;
  const hasReadingStats = completedCount > 0 || lifeBookCount > 0;
  if (!hasRatings && !hasReadingStats && !yes24Rating) {
    return yes24RatingSlot ?? null;
  }

  return (
    <div
      id='public-rating-summary'
      className='grid scroll-mt-24 gap-4 rounded-2xl bg-sunken px-4 py-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] sm:items-center sm:gap-6 sm:px-6 sm:py-5'
    >
      <div className={`min-w-0 space-y-1 ${hasRatings ? '' : 'sm:col-span-2'}`}>
        {hasRatings ? (
          <>
            <p className='text-sm font-medium text-text-body'>
              page0127. 평균 별점
            </p>
            <div className='flex flex-wrap items-baseline gap-x-2 gap-y-0.5'>
              <p className='inline-flex items-baseline gap-1.5 tabular-nums'>
                <strong className='text-3xl font-semibold tracking-tight text-text-strong'>
                  {avgRating.toFixed(1)}
                </strong>
                <span className='text-sm text-text-subtle'>/ {RATING_MAX}</span>
              </p>
              <span className='text-xs text-text-subtle'>
                {ratingCount.toLocaleString('ko-KR')}명이 평가
              </span>
            </div>
            <div aria-hidden='true' className='flex gap-1'>
              {Array.from({ length: RATING_MAX }, (_, index) => {
                const fill = Math.min(1, Math.max(0, avgRating - index)) * 100;
                return (
                  <span key={index} className='relative block size-4'>
                    <Star className='size-full fill-line text-line' />
                    <Star
                      className='absolute inset-0 size-full fill-chart-4 text-chart-4'
                      style={{ clipPath: `inset(0 ${100 - fill}% 0 0)` }}
                    />
                  </span>
                );
              })}
            </div>
          </>
        ) : (
          hasReadingStats && (
            <p className='text-sm text-text-subtle'>
              page0127. 별점이 아직 없어요
            </p>
          )
        )}
        {hasReadingStats && (
          <dl className='flex flex-wrap gap-x-4 gap-y-1 pt-2 text-sm tabular-nums'>
            <div className='flex items-baseline gap-1.5'>
              <dt className='text-text-subtle'>완독</dt>
              <dd className='font-semibold text-text-strong'>
                {completedCount.toLocaleString('ko-KR')}명
              </dd>
            </div>
            {lifeBookCount > 0 && (
              <div className='flex items-baseline gap-1.5'>
                <dt className='font-medium text-primary'>인생책</dt>
                <dd className='font-semibold text-text-strong'>
                  {lifeBookCount.toLocaleString('ko-KR')}명
                </dd>
              </div>
            )}
          </dl>
        )}
        {typicalDays !== null && (
          <p className='text-xs text-text-subtle'>
            보통 {typicalDays}일 걸려 완독
          </p>
        )}
        {yes24Rating && (
          <Yes24RatingLine
            rating={yes24Rating}
            separated={hasRatings || hasReadingStats}
          />
        )}
        {yes24RatingSlot}
      </div>

      {hasRatings && (
        <div className='min-w-0 border-t border-line pt-3 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-6'>
          <dl
            aria-label='별점 분포'
            className='space-y-1.5 text-xs text-text-subtle'
          >
            {Array.from(
              { length: RATING_MAX },
              (_, index) => RATING_MAX - index
            ).map((score) => {
              const count = ratingDistribution[score - 1];
              return (
                <div
                  key={score}
                  className='grid grid-cols-[2rem_minmax(0,1fr)] items-center gap-2'
                >
                  <dt>{score}점</dt>
                  <dd className='grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2.5'>
                    <span
                      aria-hidden='true'
                      className='h-1.5 overflow-hidden rounded-full bg-line'
                    >
                      <span
                        className='block h-full rounded-full bg-primary'
                        style={{ width: `${(count / ratingCount) * 100}%` }}
                      />
                    </span>
                    <span className='min-w-12 text-right tabular-nums'>
                      {count.toLocaleString('ko-KR')}명
                    </span>
                  </dd>
                </div>
              );
            })}
          </dl>
        </div>
      )}
    </div>
  );
};

/**
 * 책 상세 C안의 A 단계 — "읽은 사람의 한 줄" (HJ, 2026-12-04).
 *
 * 왜 있나: 방문자에게 이 책을 읽은 사람의 말이 하나도 안 보였다. 메타 설명은 "남긴 문장"을
 * 약속하는데 화면엔 다른 서점과 같은 출판사 소개뿐이었다. 공개 한 줄평은 이미 각자의 서재 책 페이지
 * (/{username}/{bookId})에서 공개 중이라 새로 여는 정보가 아니다 — 책 단위로 모아 보여 줄 뿐.
 *
 * 서버 컴포넌트: ISR 캐시 HTML 에 글이 그대로 실려 검색엔진이 읽는다.
 * 이름·얼굴 없이 "한 리더" — 낯선 리더는 얼굴을 보이지 않는다는 규칙(reader-exposure) 그대로.
 * 지어낸 한 줄평은 넣지 않는다(HJ 2026-12-04) — 실제 공개 기록만.
 */
export const BookReaderReviews = ({
  book,
  reviews,
  totalCount,
  ratingStats,
  yes24Rating,
  yes24RatingSlot,
}: {
  book: GlobalBook;
  reviews: PublicReview[];
  /** 화면에 다 못 그린 것까지 센 수 */
  totalCount: number;
  ratingStats: RatingStats;
  yes24Rating?: Yes24Rating | null;
  yes24RatingSlot?: ReactNode;
}) => {
  const shown = reviews.slice(0, VISIBLE_REVIEWS);
  const folded = reviews.slice(VISIBLE_REVIEWS);

  return (
    <section
      aria-labelledby='reader-reviews-heading'
      className='flex flex-col gap-4 border-t border-line pt-6'
    >
      <h2 id='reader-reviews-heading' className='heading-2'>
        {totalCount > 0
          ? '읽은 사람의 한 줄'
          : ratingStats.completedCount > 0 || ratingStats.lifeBookCount > 0
            ? '읽은 사람의 기록'
            : '이 책의 평점'}
        {totalCount > 0 && (
          <span className='ml-2 text-text-subtle tabular-nums'>
            {totalCount}
          </span>
        )}
      </h2>

      <BookRatingSummary
        {...ratingStats}
        yes24Rating={yes24Rating}
        yes24RatingSlot={yes24RatingSlot}
      />

      {shown.length > 0 && (
        <ul className='flex flex-col gap-2'>
          {shown.map((item, index) => (
            <ReviewItem key={index} item={item} />
          ))}
        </ul>
      )}

      {folded.length > 0 && (
        <details className='group'>
          <summary className='cursor-pointer list-none text-sm font-medium text-text-subtle hover:text-text-strong [&::-webkit-details-marker]:hidden'>
            <span className='group-open:hidden'>
              한 줄평 {folded.length}개 더 보기
            </span>
            <span className='hidden group-open:inline'>접기</span>
          </summary>
          <ul className='mt-2 flex flex-col gap-2'>
            {folded.map((item, index) => (
              <ReviewItem key={index} item={item} />
            ))}
          </ul>
        </details>
      )}

      {totalCount > reviews.length && (
        <p className='text-xs text-text-subtle'>
          최근 {reviews.length}개만 보여 드려요.
        </p>
      )}

      {/* 손님·로그인 모두 — 로그인 여부로 늦게 생기거나 접히면 아래 책 소개가 밀린다(2026-12-07 CLS) */}
      {totalCount > 0 && <BookReviewWriteCta book={book} />}
    </section>
  );
};

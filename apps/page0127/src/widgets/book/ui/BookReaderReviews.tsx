import { Star } from 'lucide-react';

import { RATING_MAX } from '@/entities/book';

import { BookReviewWriteCta } from './BookReviewWriteCta';

import type { GlobalBook } from '@/entities/book';
import type { PublicReview } from '@/entities/book/model/publicReviews';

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
      <blockquote className='break-keep text-text-strong'>
        &ldquo;{item.review}&rdquo;
      </blockquote>
      <p className='mt-1.5 text-xs text-text-subtle'>{meta}</p>
    </li>
  );
};

/** 별점 분포 — 5점부터 위에서 아래로. 막대 길이는 가장 많은 칸 기준 */
const RatingBars = ({
  distribution,
  ratingCount,
}: {
  distribution: [number, number, number, number, number];
  ratingCount: number;
}) => {
  if (ratingCount === 0) return null;
  const max = Math.max(...distribution, 1);

  return (
    <dl
      aria-label={`별점 분포, ${ratingCount}명`}
      className='grid grid-cols-[auto_1fr_auto] items-center gap-x-2 gap-y-1 text-xs text-text-subtle'
    >
      {Array.from({ length: RATING_MAX }, (_, i) => RATING_MAX - i).map(
        (score) => {
          const count = distribution[score - 1];
          return (
            <div key={score} className='contents'>
              <dt className='flex items-center gap-0.5 tabular-nums'>
                <Star aria-hidden='true' className='size-3 text-chart-4' />
                {score}
              </dt>
              <dd className='h-1.5 overflow-hidden rounded-full bg-line-soft'>
                <span
                  className='block h-full rounded-full bg-chart-4'
                  style={{ width: `${(count / max) * 100}%` }}
                />
              </dd>
              <dd className='w-6 text-right tabular-nums'>{count}명</dd>
            </div>
          );
        }
      )}
    </dl>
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
  ratingDistribution,
  ratingCount,
}: {
  book: GlobalBook;
  reviews: PublicReview[];
  /** 화면에 다 못 그린 것까지 센 수 */
  totalCount: number;
  ratingDistribution: [number, number, number, number, number];
  ratingCount: number;
}) => {
  const shown = reviews.slice(0, VISIBLE_REVIEWS);
  const folded = reviews.slice(VISIBLE_REVIEWS);

  return (
    <section
      aria-labelledby='reader-reviews-heading'
      className='flex flex-col gap-4 border-t border-line pt-6'
    >
      <h2 id='reader-reviews-heading' className='heading-2'>
        읽은 사람의 한 줄
        <span className='ml-2 text-text-subtle tabular-nums'>{totalCount}</span>
      </h2>

      <RatingBars distribution={ratingDistribution} ratingCount={ratingCount} />

      <ul className='flex flex-col gap-2'>
        {shown.map((item, index) => (
          <ReviewItem key={index} item={item} />
        ))}
      </ul>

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
      <BookReviewWriteCta book={book} />
    </section>
  );
};

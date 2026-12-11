import { formatCompletedOn, RATING_LABEL_FALLBACK } from './bookDetailFormat';

import type { ShelfBook } from '../model/shelfLayout';
import type { ReactNode } from 'react';

/**
 * 책을 누르면 그 책을 읽던 때로(HJ, 2026-12-07) — 별점, 한줄평, 다 읽은 날.
 * 나만의 메모는 주인만 읽는 기록(book_memos)이라 서재 장면에선 보여 주지 않는다.
 */
export const BookDetailCard = ({
  book,
  onClose,
  showEmptyReview = false,
  completionForm,
}: {
  book: ShelfBook;
  onClose: () => void;
  showEmptyReview?: boolean;
  completionForm?: ReactNode;
}) => {
  const detail = book.detail;
  if (!detail) return null;
  const review = detail.review?.trim();
  return (
    <div
      className='w-full max-w-[390px] rounded-lg border border-line bg-sunken p-3 text-left'
      data-testid='book-detail'
    >
      <div className='flex gap-3'>
        {detail.cover && (
          // eslint-disable-next-line @next/next/no-img-element -- 장면과 같은 작은 YES24 사본, 최적화 필요 없음
          <img
            src={detail.cover}
            alt=''
            className='h-[84px] w-[58px] shrink-0 rounded-sm object-cover shadow-sm'
          />
        )}
        <div className='min-w-0 flex-1'>
          <p className='text-[15px] font-semibold text-text-strong wrap-anywhere'>
            {book.title}
          </p>
          {detail.author && (
            <p className='truncate text-[12px] text-text-subtle'>
              {detail.author}
            </p>
          )}
          <p className='mt-1 text-[13px] text-text-body'>
            {completionForm
              ? '읽는 중'
              : detail.lifeBook
                ? '인생책'
                : detail.rating
                  ? `${'★'.repeat(detail.rating)}${'☆'.repeat(Math.max(0, 5 - detail.rating))}`
                  : RATING_LABEL_FALLBACK}
            {detail.completedOn &&
              ` · ${formatCompletedOn(detail.completedOn)}`}
          </p>
          {!completionForm && (review || showEmptyReview) && (
            <div className='mt-3 border-t border-line pt-2.5'>
              <p className='text-xs font-semibold text-text-body'>한 줄 평</p>
              {review ? (
                <blockquote className='mt-1 text-sm leading-relaxed text-text-strong wrap-anywhere whitespace-pre-line'>
                  {review}
                </blockquote>
              ) : (
                <p className='mt-1 text-[13px] text-text-subtle'>
                  남긴 한 줄 평이 없어요.
                </p>
              )}
            </div>
          )}
        </div>
        <button
          type='button'
          onClick={onClose}
          className='self-start text-[13px] text-text-subtle'
          aria-label='닫기'
        >
          ✕
        </button>
      </div>
      {completionForm}
    </div>
  );
};

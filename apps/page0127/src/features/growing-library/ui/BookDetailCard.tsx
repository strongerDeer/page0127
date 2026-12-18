import { CoverImage } from '@repo/ui';

import { formatCompletedOn, RATING_LABEL_FALLBACK } from './bookDetailFormat';
import { RoomCloseButton } from './RoomCloseButton';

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
      className='relative w-full max-w-[390px] rounded-lg border border-line bg-sunken p-3 text-left'
      data-testid='book-detail'
    >
      <div className='flex gap-3'>
        {(detail.cover || detail.coverFallback) && (
          <span className='flex h-[84px] w-[58px] shrink-0 items-start justify-center'>
            <CoverImage
              src={detail.cover}
              fallbackSrc={detail.coverFallback}
              alt=''
              width={58}
              height={84}
              small
              className='h-auto max-h-full w-auto max-w-full rounded-sm object-contain shadow-sm outline-1 -outline-offset-1 outline-line'
            />
          </span>
        )}
        <div className='min-w-0 flex-1'>
          <p className='pr-9 text-[15px] font-semibold text-text-strong wrap-anywhere'>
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
      </div>
      <div className='absolute top-0.5 right-0.5'>
        <RoomCloseButton label='책의 독서 기록 닫기' onClose={onClose} />
      </div>
      {completionForm}
    </div>
  );
};

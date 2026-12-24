import { useEffect, useRef } from 'react';

import { CoverImage } from '@repo/ui';
import { Heart } from 'lucide-react';

import {
  isTaste,
  TASTE_EVIDENCE,
  TASTE_GENRE,
  TASTE_THRESHOLD,
  type TasteEvidenceId,
} from '../model/tasteProps';
import { formatCompletedOn } from './bookDetailFormat';
import { RoomCloseButton } from './RoomCloseButton';

import type { ShelfBook } from '../model/shelfLayout';

const BookRecords = ({ books }: { books: ShelfBook[] }) => (
  <ul className='divide-y divide-line' data-taste-records>
    {books.map(({ id, title, detail }) => (
      <li key={id} className='space-y-1 px-1 py-3 wrap-anywhere break-keep'>
        <h3 className='text-[14px] leading-snug font-semibold text-text-strong'>
          {title}
        </h3>
        {detail?.completedOn && (
          <p className='text-xs leading-snug text-text-subtle'>
            <time dateTime={detail.completedOn}>
              {formatCompletedOn(detail.completedOn)}
            </time>
          </p>
        )}
        {detail?.review && (
          <p className='text-[13px] leading-relaxed whitespace-pre-line text-text-body'>
            “{detail.review}”
          </p>
        )}
      </li>
    ))}
  </ul>
);

export const TasteEvidenceShelf = ({
  id,
  books,
  onClose,
  onAdoptCat,
  catPopup,
  headingText,
  onHide,
  hiding,
  hideError,
}: {
  id: TasteEvidenceId;
  books: ShelfBook[];
  onClose: () => void;
  onAdoptCat?: () => void;
  catPopup?: { heartOnly: boolean; toggle: () => void };
  headingText?: string;
  onHide?: () => void;
  hiding?: boolean;
  hideError?: string;
}) => {
  const shelf = useRef<HTMLElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const { panelId, title } = TASTE_EVIDENCE[id];
  const firstBooks = books.slice(0, TASTE_THRESHOLD);
  const remainingBooks = books.slice(TASTE_THRESHOLD);

  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
    shelf.current?.scrollIntoView({ block: 'nearest' });
  }, []);

  return (
    <section
      ref={shelf}
      id={panelId}
      aria-labelledby={`${panelId}-title`}
      className='w-full max-w-[390px] rounded-lg border border-line bg-card p-3'
      onKeyDown={(event) => {
        if (event.key !== 'Escape') return;
        event.stopPropagation();
        onClose();
      }}
    >
      <div className='mb-3 flex items-center justify-between gap-2'>
        <h2
          id={`${panelId}-title`}
          ref={heading}
          tabIndex={-1}
          className='font-semibold text-text-strong outline-hidden'
        >
          {headingText ?? title}{' '}
          <span className='text-sm font-normal text-text-subtle'>
            {isTaste(id) ? `근거 ${books.length}권` : `${books.length}권`}
          </span>
        </h2>
        <RoomCloseButton label='소품의 독서 기록 닫기' onClose={onClose} />
      </div>
      {isTaste(id) && (
        <p className='mb-3 text-sm leading-relaxed text-text-body'>
          {TASTE_GENRE[id]} 분야에서 소품 조건에 맞는 책을 {TASTE_THRESHOLD}권 이상 완독해 이 소품이 놓였어요.
          독서 균형은 더 넓은 분야별로 집계해요.
        </p>
      )}
      {onHide && (
        <div className='mb-3 space-y-2'>
          <button
            type='button'
            disabled={hiding}
            onClick={onHide}
            className='min-h-9 rounded-md border border-line px-3 text-sm text-text-body hover:bg-sunken disabled:opacity-60'
          >
            {hiding ? '빼는 중…' : '이 소품 빼기'}
          </button>
          {hideError && <p role='alert' className='text-xs text-text-body'>{hideError}</p>}
        </div>
      )}
      {catPopup && (
        <div className='mb-3 grid justify-items-start gap-2 rounded-lg bg-sunken p-3'>
          <p id={`${panelId}-heart-only-description`} className='text-sm leading-snug break-keep text-text-body'>
            {catPopup.heartOnly
              ? '지금은 고양이를 누르면 하트만 떠요.'
              : '하트만 보기로 바꿔도 서재 보기 옵션에서 이 기록을 다시 열 수 있어요.'}
          </p>
          <button
            type='button'
            aria-describedby={`${panelId}-heart-only-description`}
            onClick={catPopup.toggle}
            className='inline-flex min-h-11 items-center gap-2 rounded-md bg-primary px-3 text-sm font-semibold text-primary-foreground hover:bg-primary/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary'
          >
            <Heart size={16} fill='currentColor' aria-hidden='true' />
            {catPopup.heartOnly ? '고양이 팝업 다시 켜기' : '다음부터 하트만 보기'}
          </button>
        </div>
      )}
      {onAdoptCat && (
        <button
          type='button'
          onClick={onAdoptCat}
          className='mb-3 min-h-10 w-full cursor-pointer rounded-md border border-primary px-3 text-sm font-semibold text-primary hover:bg-sunken'
        >
          내 방에 들이기
        </button>
      )}
      <div
        aria-hidden='true'
        data-taste-covers
        className='grid h-30 grid-cols-3 items-end rounded-t-sm border-b-[6px] border-[#ddbc93] bg-white'
      >
        {firstBooks.map(({ id, title, color, detail }) => (
          <div key={id} className='flex min-w-0 justify-center px-1'>
            <CoverImage
              src={detail?.cover}
              fallbackSrc={detail?.coverFallback}
              alt=''
              width={68}
              height={98}
              small
              className='max-h-[98px] w-auto max-w-full rounded-sm object-contain shadow-sm outline-1 -outline-offset-1 outline-line'
              fallback={
                <span
                  aria-hidden='true'
                  className='grid h-[98px] w-[68px] max-w-full place-items-center overflow-hidden rounded-r-xs border-l-4 border-l-black/15 p-1.5 text-center font-serif text-[11px] leading-tight font-semibold wrap-anywhere break-keep text-[#171c26]'
                  style={{ backgroundColor: color }}
                >
                  <span className='line-clamp-5'>{title}</span>
                </span>
              }
            />
          </div>
        ))}
      </div>
      <BookRecords books={firstBooks} />
      {remainingBooks.length > 0 && (
        <details className='group/more border-t border-line'>
          <summary className='cursor-pointer rounded-sm px-1 py-2 text-left text-[13px] font-medium text-text-body hover:bg-sunken'>
            <span className='group-open/more:hidden'>
              나머지 {remainingBooks.length}권 보기
            </span>
            <span className='hidden group-open/more:inline'>
              추가 기록 접기
            </span>
          </summary>
          <BookRecords books={remainingBooks} />
        </details>
      )}
    </section>
  );
};

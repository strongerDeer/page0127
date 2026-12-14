'use client';
import { useState } from 'react';

import { Avatar, AvatarFallback, AvatarImage } from '@repo/ui';

import { IntentPrefetchLink } from '@/shared/ui/IntentPrefetchLink';
import { RECORD_SURFACE_CLASS } from '@/shared/ui/recordSurface';

import { isRated } from '@/entities/book';
import { toInitial } from '@/entities/profile/model/displayName';

import { BookRecordRating } from './BookDetailLayout';

import type { BookInfoOwner } from '../model/bookInfoOwner';
const STATUS_TEXT: Record<BookInfoOwner['status'], string> = {
  completed: '완독',
  reading: '읽는 중',
  want_to_read: '읽고 싶은 책',
};

/** 처음엔 문장 2개만 — 책 정보 페이지의 다른 칸을 밀어내지 않게 */
const QUOTE_PREVIEW = 2;

export const OwnerRecord = ({ data }: { data: BookInfoOwner }) => {
  const [quotesOpen, setQuotesOpen] = useState(false);
  const libraryHref = `/${encodeURIComponent(data.username)}`;
  const recordHref = `${libraryHref}/${encodeURIComponent(data.recordId)}`;
  const quotes = quotesOpen ? data.quotes : data.quotes.slice(0, QUOTE_PREVIEW);
  const hiddenQuotes = data.quotes.length - quotes.length;
  const meta = [
    data.status === 'completed' && data.completedWhen
      ? `완독 ${data.completedWhen}`
      : STATUS_TEXT[data.status],
  ];

  return (
    <section
      aria-label={`${data.displayName}님의 기록`}
      className={`rounded-2xl border p-4 sm:p-5 ${RECORD_SURFACE_CLASS}`}
    >
      <div className='flex items-center gap-2.5'>
        <Avatar className='size-8'>
          <AvatarImage src={data.photoUrl ?? undefined} alt='' />
          <AvatarFallback className='bg-accent text-xs text-accent-foreground'>
            {toInitial({ nickname: data.displayName, username: data.username })}
          </AvatarFallback>
        </Avatar>
        <h2 className='min-w-0 flex-1 truncate font-semibold text-text-strong'>
          <IntentPrefetchLink href={libraryHref} className='hover:underline'>
            {data.displayName}
          </IntentPrefetchLink>
          님의 기록
        </h2>
      </div>

      <p className='mt-2 flex flex-wrap items-center gap-x-2 text-sm text-text-subtle'>
        {meta}
        {isRated(data.rating) && (
          <>
            <span aria-hidden='true'>·</span>
            <BookRecordRating rating={data.rating} label='서재 주인의 별점' />
          </>
        )}
        {data.isLifeBook && (
          <>
            <span aria-hidden='true'>·</span>
            <span className='font-medium text-primary'>인생책</span>
          </>
        )}
      </p>

      {data.startDate && data.readingDays === 1 && (
        <p className='mt-1 text-sm text-text-subtle'>1일 걸림</p>
      )}

      {data.startDate && data.readingDays !== 1 && (
        <p className='mt-1 text-sm text-text-subtle'>
          {data.readingDays && data.completedWhen
            ? `읽은 기간 ${data.startDate} ~ ${data.completedWhen} · ${data.readingDays}일 걸림`
            : `읽기 시작한 날 ${data.startDate}`}
        </p>
      )}

      {data.oneLineReview && (
        <blockquote className='mt-3 rounded-xl bg-card p-3 leading-relaxed whitespace-pre-wrap wrap-anywhere text-text-body'>
          “{data.oneLineReview}”
        </blockquote>
      )}

      {data.quotes.length > 0 && (
        <div className='mt-4'>
          <h3 className='text-sm font-semibold text-primary'>
            모은 문장 {data.quotes.length}
          </h3>
          <ul className='mt-1 space-y-2'>
            {quotes.map((quote) => (
              <li
                key={quote.id}
                className='border-l-[3px] border-primary/30 py-0.5 pl-3 text-sm leading-relaxed whitespace-pre-wrap text-text-body'
              >
                {quote.text}
                {quote.page !== null && (
                  <span className='text-text-subtle'> · {quote.page}쪽</span>
                )}
              </li>
            ))}
          </ul>
          {hiddenQuotes > 0 && (
            <button
              type='button'
              onClick={() => setQuotesOpen(true)}
              className='mt-2 text-sm text-primary hover:underline'
            >
              문장 {hiddenQuotes}개 더 보기
            </button>
          )}
        </div>
      )}

      <div className='mt-4 flex flex-wrap gap-x-4 gap-y-1 text-sm'>
        <IntentPrefetchLink
          href={libraryHref}
          className='text-primary hover:underline'
        >
          {data.displayName}님의 서재 구경하기 →
        </IntentPrefetchLink>
        <IntentPrefetchLink
          href={recordHref}
          className='text-text-subtle hover:text-text-strong hover:underline'
        >
          기록 페이지
        </IntentPrefetchLink>
      </div>
    </section>
  );
};

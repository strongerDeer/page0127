'use client';

import { useState } from 'react';

import { useSearchParams } from 'next/navigation';

import { Avatar, AvatarFallback, AvatarImage } from '@repo/ui';
import { useQuery } from '@tanstack/react-query';

import { apiClient } from '@/shared/api/client';
import { IntentPrefetchLink } from '@/shared/ui/IntentPrefetchLink';
import { RECORD_SURFACE_CLASS } from '@/shared/ui/recordSurface';

import { isRated } from '@/entities/book';
import { toInitial } from '@/entities/profile/model/displayName';

import { BookDetailBackLink, BookRecordRating } from './BookDetailLayout';

import type { BookInfoOwner } from '../model/bookInfoOwner';

const STATUS_TEXT: Record<BookInfoOwner['status'], string> = {
  completed: '완독',
  reading: '읽는 중',
  want_to_read: '읽고 싶은 책',
};

/** 처음엔 문장 2개만 — 책 정보 페이지의 다른 칸을 밀어내지 않게 */
const QUOTE_PREVIEW = 2;

/** 서재에서 책을 눌러 들어왔을 때만 ?from=아이디&rec=기록id 가 붙는다(/[username]/[bookId]/info) */
const useOwnerParams = () => {
  const searchParams = useSearchParams();
  const from = searchParams.get('from');
  const rec = searchParams.get('rec');
  return from && rec ? { from, rec } : null;
};

const useBookInfoOwner = (isbn: string) => {
  const owner = useOwnerParams();
  const query = useQuery({
    queryKey: ['books', 'info-owner', isbn, owner?.from, owner?.rec],
    queryFn: async () => {
      const { data } = await apiClient.get<BookInfoOwner | null>(
        `/books/info/${encodeURIComponent(isbn)}/owner`,
        { params: owner }
      );
      return data;
    },
    enabled: !!owner,
    staleTime: 1000 * 60,
  });
  return { owner, ...query };
};

/**
 * 맨 위 "← 전체 도서" 자리 — 서재에서 왔으면 "← OO님의 서재로".
 *
 * 페이지는 CDN 캐시(ISR)라 서버에서 ?from 을 읽지 않는다. Suspense 의 fallback 으로
 * 원래 링크(전체 도서)를 넘겨받아, 서재에서 온 게 아니면 그대로 그린다.
 */
export const BookInfoBackLink = ({ isbn }: { isbn: string }) => {
  const { owner, data } = useBookInfoOwner(isbn);
  if (!owner) return <AllBooksBackLink />;

  const name = data?.displayName ?? owner.from;
  return (
    <BookDetailBackLink href={`/${encodeURIComponent(owner.from)}`}>
      {name}님의 서재로
    </BookDetailBackLink>
  );
};

export const AllBooksBackLink = () => (
  <BookDetailBackLink href='/books/all'>전체 도서</BookDetailBackLink>
);

/**
 * 책 정보 페이지 맨 위 "OO님의 기록" 카드 (2026-12-09 HJ D안).
 *
 * 남의 서재에서 책을 누르면 얇은 기록 페이지 대신 책 정보 페이지로 오고, 여기서 그 사람의 기록을 본다.
 * - 모두: 상태·완독일·별점·한줄평
 * - 공식 서재(/page0127)만: 모은 문장까지. 메모는 본인만 읽는다.
 * 바탕은 "기록" 표시인 옅은 파랑(RECORD_SURFACE_CLASS) — 내 기록 페이지와 같은 색.
 */
export const BookInfoOwnerCard = ({ isbn }: { isbn: string }) => {
  const { owner, data, isPending, isError } = useBookInfoOwner(isbn);
  const [quotesOpen, setQuotesOpen] = useState(false);

  if (!owner || isError) return null;

  // 자리를 먼저 잡아 카드가 늦게 끼어들며 아래를 밀지 않게(CLS)
  if (isPending) {
    return (
      <div
        aria-hidden='true'
        className={`h-32 animate-pulse rounded-2xl border ${RECORD_SURFACE_CLASS}`}
      />
    );
  }
  if (!data) return null;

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

'use client';

import { useState } from 'react';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';

import { Avatar, AvatarFallback, AvatarImage } from '@repo/ui';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Star } from 'lucide-react';

import { apiClient } from '@/shared/api/client';
import { RECORD_SURFACE_CLASS } from '@/shared/ui/recordSurface';

import { isRated } from '@/entities/book';
import { toInitial } from '@/entities/profile/model/displayName';

import type { BookInfoOwner } from '../model/bookInfoOwner';

const STATUS_TEXT: Record<BookInfoOwner['status'], string> = {
  completed: '완독',
  reading: '읽는 중',
  want_to_read: '읽고 싶은 책',
};

/** 4줄(line-clamp-4)을 넘길 만한 메모만 "펼치기"를 단다 — 줄 수 또는 대략 글자 수 */
const isLongMemo = (memo: string) =>
  memo.split('\n').length > 4 || memo.length > 160;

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
    <BackLink href={`/${encodeURIComponent(owner.from)}`}>
      {name}님의 서재로
    </BackLink>
  );
};

export const AllBooksBackLink = () => (
  <BackLink href='/books/all'>전체 도서</BackLink>
);

const BackLink = ({
  href,
  children,
}: {
  href: string;
  children: React.ReactNode;
}) => (
  <Link
    href={href}
    className='inline-flex items-center gap-1 text-sm text-text-subtle transition-colors hover:text-text-strong'
  >
    <ArrowLeft aria-hidden='true' className='size-4' />
    {children}
  </Link>
);

/**
 * 책 정보 페이지 맨 위 "OO님의 기록" 카드 (2026-12-09 HJ D안).
 *
 * 남의 서재에서 책을 누르면 얇은 기록 페이지 대신 책 정보 페이지로 오고, 여기서 그 사람의 기록을 본다.
 * - 모두: 상태·완독일·별점·한줄평
 * - 공식 서재(/page0127)만: 메모·모은 문장까지(HJ 결정)
 * 바탕은 "기록" 표시인 옅은 파랑(RECORD_SURFACE_CLASS) — 내 기록 페이지와 같은 색.
 */
export const BookInfoOwnerCard = ({ isbn }: { isbn: string }) => {
  const { owner, data, isPending, isError } = useBookInfoOwner(isbn);
  const [memoOpen, setMemoOpen] = useState(false);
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
          <Link href={libraryHref} className='hover:underline'>
            {data.displayName}
          </Link>
          님의 기록
        </h2>
      </div>

      <p className='mt-2 flex flex-wrap items-center gap-x-2 text-sm text-text-subtle'>
        {meta}
        {isRated(data.rating) && (
          <>
            <span aria-hidden='true'>·</span>
            <span className='flex items-center gap-1 font-medium text-text-strong'>
              <Star
                aria-hidden='true'
                className='size-3.5 fill-chart-4 text-chart-4'
              />
              {data.isLifeBook ? '인생책' : `${data.rating}점`}
            </span>
          </>
        )}
      </p>

      {data.oneLineReview && (
        <blockquote className='mt-3 rounded-xl bg-card p-3 text-text-body'>
          “{data.oneLineReview}”
        </blockquote>
      )}

      {data.memo && (
        <div className='mt-4'>
          <h3 className='text-sm font-semibold text-primary'>메모</h3>
          <p
            className={`mt-1 whitespace-pre-wrap text-sm leading-relaxed text-text-body ${
              memoOpen ? '' : 'line-clamp-4'
            }`}
          >
            {data.memo}
          </p>
          {!memoOpen && isLongMemo(data.memo) && (
            <button
              type='button'
              onClick={() => setMemoOpen(true)}
              className='mt-1 text-sm text-primary hover:underline'
            >
              펼치기
            </button>
          )}
        </div>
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
        <Link href={libraryHref} className='text-primary hover:underline'>
          {data.displayName}님의 서재 구경하기 →
        </Link>
        <Link
          href={recordHref}
          className='text-text-subtle hover:text-text-strong hover:underline'
        >
          기록 페이지
        </Link>
      </div>
    </section>
  );
};

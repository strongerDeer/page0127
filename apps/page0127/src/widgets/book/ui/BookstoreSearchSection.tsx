'use client';

import { useEffect, useMemo, useRef, useTransition } from 'react';

import Link from 'next/link';
import { useRouter } from 'next/navigation';

import { BookCover, Button } from '@repo/ui';
import { useQuery, useQueryClient } from '@tanstack/react-query';

import { searchBooks } from '@/shared/api/book';
import { trackEvent } from '@/shared/lib/analytics/trackEvent';
import { BookLoading } from '@/shared/ui/BookLoading';

import { createBookSearchPager } from '@/features/book/api/bookSearchPager';
import { rememberBookstoreSelection } from '@/features/book/lib/bookstoreSelection';

import type { ProviderBook } from '@/entities/book';
import type { ProviderSearchResult } from '@/shared/api/book-provider/types';

/** 전체 도서 검색 밑에 보여 줄 서점 결과 수 — 더 필요하면 /books/add 에서 이어서 찾는다 */
const SHOWN_COUNT = 5;
const WINDOW_CACHE_MS = 30_000;

const waitForWindow = (
  request: Promise<ProviderSearchResult>,
  signal: AbortSignal
) =>
  new Promise<ProviderSearchResult>((resolve, reject) => {
    // Cancelling a preview stops its scan without cancelling the shared fetch.
    const abort = () => reject(signal.reason);
    signal.addEventListener('abort', abort, { once: true });
    void request.then(resolve, reject).finally(() => {
      signal.removeEventListener('abort', abort);
    });
    if (signal.aborted) abort();
  });

type BookstoreSearchSectionProps = {
  /** 전체 도서에서 찾던 검색어 */
  query: string;
  /** 이미 우리 서재 결과에 있는 책의 ISBN — 서점 결과에서 뺀다 */
  excludeIsbns: string[];
};

/**
 * 전체 도서 검색 결과 아래 "서점(yes24)에서 찾은 책"
 *
 * 왜 클라이언트에서 따로 부르나:
 * - 우리 서재 결과는 서버에서 바로 그리고, 느린 외부 API(서점)는 분리해 늦게 채운다.
 *   서점이 느리거나 실패해도 위쪽 결과는 영향이 없다(점진 로딩).
 * - 새 가입자는 "검색(이미 있는 책 찾기)"과 "추가(서점에서 가져와 등록)"를 헷갈려
 *   0건 화면에서 멈춘다(Clarity 12/8) → 같은 검색어로 등록 가능한 책을 바로 보여 준다.
 */
export const BookstoreSearchSection = ({
  query,
  excludeIsbns,
}: BookstoreSearchSectionProps) => {
  const queryClient = useQueryClient();
  const exclusionKey = JSON.stringify([...new Set(excludeIsbns)].sort());
  const pager = useMemo(
    () =>
      createBookSearchPager(
        ({ signal, ...options }) => {
          signal.throwIfAborted();
          const window = queryClient.fetchQuery({
            queryKey: [
              'bookstore-search-window',
              query,
              options.page,
              options.maxResults,
            ],
            queryFn: async () => {
              const result = await searchBooks(query, {
                ...options,
                signal: AbortSignal.timeout(4000),
              });
              if (result.failedSources?.includes('bookstore')) {
                throw new Error('서점 검색 요청에 실패했어요.');
              }
              return result;
            },
            staleTime: WINDOW_CACHE_MS,
            gcTime: WINDOW_CACHE_MS,
            retry: false,
          });
          return waitForWindow(window, signal);
        },
        SHOWN_COUNT,
        false,
        {
          excludeIsbns: new Set<string>(JSON.parse(exclusionKey)),
          lookAhead: false,
        }
      ),
    [exclusionKey, query, queryClient]
  );
  const { data, isFetching, isPending, isError, refetch } = useQuery({
    queryKey: ['bookstore-search', query, exclusionKey],
    queryFn: ({ signal }) => pager.loadPage(1, signal),
    staleTime: WINDOW_CACHE_MS,
    retry: false,
    refetchOnWindowFocus: false,
  });
  const router = useRouter();
  const [isNavigating, startNavigation] = useTransition();
  const navigationStarted = useRef(false);

  useEffect(() => {
    if (!isNavigating) navigationStarted.current = false;
  }, [isNavigating]);

  const shown = data?.books ?? [];
  const failed = isError || !!data?.failed;
  const needsCheck = !!data?.needsCheck || isError;
  const checking = isPending || (isFetching && needsCheck);

  // 서점 추가 검색은 자체 목록과 분리한다. 진행 중이거나 더 확인할 결과를 0건으로 세지 않는다.
  const reported = useRef(new Set<string>());
  useEffect(() => {
    if (isFetching || isPending || (!failed && needsCheck && !shown.length))
      return;
    const event = failed
      ? 'catalog_search_failed'
      : shown.length
        ? 'catalog_search'
        : 'catalog_search_empty';
    if (reported.current.has(event)) return;
    reported.current.add(event);
    trackEvent(event, { location: 'bookstore' });
  }, [failed, isFetching, isPending, needsCheck, shown.length]);

  const addHref = (book: ProviderBook) =>
    `/books/add?${new URLSearchParams({ isbn: book.isbn, title: book.title })}`;
  const moreHref = `/books/add?${new URLSearchParams({ q: query })}`;
  const manualHref = `/books/add?${new URLSearchParams({ mode: 'manual', title: query })}`;

  return (
    <section aria-labelledby='bookstore-results' className='mt-10 space-y-3'>
      <div>
        <h2
          id='bookstore-results'
          className='text-base font-semibold text-text-strong'
        >
          서점(yes24)에서 찾은 책
        </h2>
        <p className='mt-1 text-xs text-text-subtle'>
          아직 page0127.에 없는 책이라면 &lsquo;추가&rsquo;를 눌러 바로 기록해
          보세요.
        </p>
      </div>

      {checking && (
        <BookLoading
          label='서점에서 찾는 중…'
          className='border-t border-line py-6'
          delayed
        />
      )}

      {shown.length > 0 && (
        <ul className='divide-y divide-line-soft border-y border-line'>
          {shown.map((book) => (
            <li key={book.isbn} className='flex items-center gap-4 py-3.5'>
              <BookCover
                src={book.coverImage}
                title={book.title}
                decorative
                size='sm'
              />
              <div className='min-w-0 flex-1'>
                <p className='truncate text-base font-medium text-text-strong'>
                  {book.title}
                </p>
                <p className='mt-0.5 truncate text-sm text-text-subtle'>
                  {book.author}
                </p>
                <p className='mt-1 truncate text-xs text-text-subtle'>
                  {book.publisher}
                  {book.pubDate && ` · ${book.pubDate}`}
                </p>
              </div>
              <Button asChild size='sm' variant='outline' className='shrink-0'>
                <Link
                  href={addHref(book)}
                  prefetch={false}
                  aria-disabled={isNavigating || undefined}
                  onNavigate={(event) => {
                    event.preventDefault();
                    if (navigationStarted.current) return;
                    navigationStarted.current = true;
                    trackEvent('catalog_search_select', {
                      location: 'bookstore',
                    });
                    rememberBookstoreSelection(book);
                    startNavigation(() => router.push(addHref(book)));
                  }}
                >
                  추가
                </Link>
              </Button>
            </li>
          ))}
        </ul>
      )}

      {data && !checking && !needsCheck && shown.length === 0 && (
        <p className='border-t border-line py-6 text-center text-sm text-text-subtle [overflow-wrap:anywhere]'>
          서점에서도 &lsquo;{query}&rsquo;를 찾지 못했어요.
        </p>
      )}

      {needsCheck && !checking && (
        <div className='space-y-2 text-center'>
          <p
            role={failed ? 'alert' : 'status'}
            className='text-sm text-text-subtle'
          >
            {failed
              ? '서점 검색 결과를 모두 불러오지 못했어요.'
              : '뒤에 있는 검색 결과를 더 확인할 수 있어요.'}
          </p>
          <Button
            type='button'
            size='sm'
            variant='outline'
            onClick={() => void refetch()}
          >
            {failed ? '다시 시도' : '검색 결과 더 확인'}
          </Button>
        </div>
      )}

      {!checking && (
        <p className='text-center text-sm text-text-subtle'>
          {(shown.length > 0 || needsCheck) && (
            <>
              <Link href={moreHref} className='font-medium underline'>
                서점에서 더 찾아보기
              </Link>
              {' · '}
            </>
          )}
          찾는 책이 없다면{' '}
          <Link href={manualHref} className='font-medium underline'>
            직접 등록하기
          </Link>
        </p>
      )}
    </section>
  );
};

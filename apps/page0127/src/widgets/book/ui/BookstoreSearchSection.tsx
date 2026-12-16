'use client';

import { useEffect, useRef, useState, useTransition } from 'react';

import Link from 'next/link';
import { useRouter } from 'next/navigation';

import { BookCover, Button } from '@repo/ui';

import { searchBooks } from '@/shared/api/book';

import { rememberBookstoreSelection } from '@/features/book/lib/bookstoreSelection';

import type { ProviderBook } from '@/entities/book';

/** 전체 도서 검색 밑에 보여 줄 서점 결과 수 — 더 필요하면 /books/add 에서 이어서 찾는다 */
const SHOWN_COUNT = 5;

type Status = 'loading' | 'done' | 'error';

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
  const [books, setBooks] = useState<ProviderBook[]>([]);
  const [status, setStatus] = useState<Status>('loading');
  const router = useRouter();
  const [isNavigating, startNavigation] = useTransition();
  const navigationStarted = useRef(false);

  useEffect(() => {
    if (!isNavigating) navigationStarted.current = false;
  }, [isNavigating]);

  // 검색어가 바뀌면 (key 로 다시 마운트되지 않아도) 새로 부른다.
  // cancelled: 먼저 보낸 요청이 늦게 도착해 최신 검색어 결과를 덮는 것을 막는다.
  useEffect(() => {
    let cancelled = false;
    // 서점 결과는 같은 검색어면 같으므로, 우리 서재 결과가 바뀌어도(정렬 등) 다시 부르지 않는다
    // → 의존성은 query 하나. 제외할 ISBN 은 그리는 단계에서 거른다.
    searchBooks(query, { maxResults: SHOWN_COUNT + 5 })
      .then((res) => {
        if (cancelled) return;
        setBooks(res.items);
        setStatus('done');
      })
      .catch(() => {
        if (!cancelled) setStatus('error');
      });
    return () => {
      cancelled = true;
    };
  }, [query]);

  const exclude = new Set(excludeIsbns);
  const shown = books
    .filter((book) => book.isbn && !exclude.has(book.isbn))
    .slice(0, SHOWN_COUNT);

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

      {status === 'loading' && (
        <p className='border-t border-line py-6 text-center text-sm text-text-subtle'>
          서점에서 찾는 중...
        </p>
      )}

      {status === 'error' && (
        <p className='border-t border-line py-6 text-center text-sm text-text-subtle'>
          서점 검색을 불러오지 못했어요.{' '}
          <Link href={moreHref} className='underline'>
            책 추가 화면에서 다시 찾기
          </Link>
        </p>
      )}

      {status === 'done' && shown.length > 0 && (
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

      {status === 'done' && shown.length === 0 && (
        <p className='border-t border-line py-6 text-center text-sm text-text-subtle [overflow-wrap:anywhere]'>
          서점에서도 &lsquo;{query}&rsquo;를 찾지 못했어요.
        </p>
      )}

      {status !== 'loading' && (
        <p className='text-center text-sm text-text-subtle'>
          {shown.length > 0 && (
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

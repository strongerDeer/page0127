'use client';

import { useState } from 'react';

import { Button, CoverImage, Input } from '@repo/ui';
import { Check, ChevronLeft, ChevronRight, Search } from 'lucide-react';

import { searchBooks } from '@/shared/api/book';

import { fromProviderBook } from '../model/toShelfPick';

import type { ShelfPick } from '../model/types';

type ShelfSearchProps = {
  /** 목록에서 이미 고른 책인지 — isbn 이 달라도 상품번호로 알아본다 */
  isSelected: (pick: ShelfPick) => boolean;
  /** 상한에 닿았으면 새로 고를 수 없다(이미 고른 책 빼기는 된다) */
  disabled: boolean;
  onPick: (pick: ShelfPick) => void;
  /**
   * 처음부터 입력칸을 펼친다 — 히어로 B 처럼 검색이 주 행동인 화면용.
   * 기본값(false)은 "다른 책 찾아보기" 버튼으로 접어 둔다(맛보기 A).
   */
  defaultOpen?: boolean;
  /** 가운데 정렬 화면(히어로 B)용 — 입력칸·안내 문구를 가운데로 */
  centered?: boolean;
  placeholder?: string;
  includeCatalog?: boolean;
};

type Status = 'idle' | 'loading' | 'done' | 'error';

type SearchPage = {
  query: string;
  number: number;
  count: number;
  results: ShelfPick[];
};

const RESULTS_PER_PAGE = 8;

/** 목록에 없는 책 — 기존 검색 API(로그인 없이 열려 있음, 레이트 리밋만)를 쓴다 */
export const ShelfSearch = ({
  isSelected,
  disabled,
  onPick,
  defaultOpen = false,
  centered = false,
  placeholder = '책 제목이나 저자',
  includeCatalog = false,
}: ShelfSearchProps) => {
  const [open, setOpen] = useState(defaultOpen);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<Status>('idle');
  const [page, setPage] = useState<SearchPage | null>(null);
  const results = page?.results ?? [];
  const isLoading = status === 'loading';

  const loadPage = async (searchQuery: string, number: number) => {
    setStatus('loading');
    try {
      const { items, catalogItems, totalResults, catalogTotalResults } =
        await searchBooks(searchQuery, {
          page: number,
          maxResults: RESULTS_PER_PAGE,
          includeCatalog,
        });
      const books = new Map(items.map((book) => [book.isbn, book]));
      if (includeCatalog) {
        for (const book of catalogItems ?? []) {
          if (!books.has(book.isbn)) books.set(book.isbn, book);
        }
      }
      const total = Math.max(
        totalResults,
        includeCatalog ? (catalogTotalResults ?? 0) : 0
      );
      setPage({
        query: searchQuery,
        number,
        count: Math.max(number, Math.ceil(total / RESULTS_PER_PAGE)),
        results: [...books.values()].map(fromProviderBook),
      });
      setStatus('done');
    } catch {
      setStatus('error');
    }
  };

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const searchQuery = query.trim();
    if (!searchQuery || isLoading) return;
    if (page?.query !== searchQuery) setPage(null);
    void loadPage(searchQuery, 1);
  };

  if (!open) {
    return (
      <Button
        type='button'
        variant='outline'
        size='lg'
        onClick={() => setOpen(true)}
        className='mt-6 w-full gap-2'
      >
        <Search aria-hidden='true' className='size-4' />
        다른 책 찾아보기
      </Button>
    );
  }

  return (
    <div className='mt-4'>
      <form
        role='search'
        onSubmit={handleSubmit}
        className={`flex max-w-md gap-2 ${centered ? 'mx-auto' : ''}`}
      >
        <Input
          aria-label='책 제목이나 저자'
          placeholder={placeholder}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          // 버튼을 눌러 연 경우에만 바로 입력하게 한다 — 처음부터 펼친 화면에서
          // 자동 포커스를 주면 페이지를 열자마자 포커스가 히어로 중간으로 뛴다
          autoFocus={!defaultOpen}
        />
        <Button type='submit' variant='outline' disabled={isLoading}>
          <Search aria-hidden='true' className='size-4' />
          찾기
        </Button>
      </form>

      <div
        aria-live='polite'
        className={`mt-3 ${centered ? 'text-center' : ''}`}
      >
        {isLoading && <p className='text-sm text-text-subtle'>찾는 중…</p>}
        {status === 'error' && (
          <p className='text-sm text-text-subtle'>
            지금은 검색할 수 없어요. 잠시 뒤 다시 시도해 주세요.
          </p>
        )}
        {status === 'done' && results.length === 0 && (
          <p className='text-sm text-text-subtle'>
            {page?.count === 1
              ? '검색 결과가 없어요.'
              : '이 페이지에는 표시할 책이 없어요.'}
          </p>
        )}
      </div>

      {results.length > 0 && (
        <ul className='mt-2 grid gap-2 sm:grid-cols-2'>
          {results.map((pick) => {
            const on = isSelected(pick);
            return (
              <li key={pick.book.isbn} className='only:col-span-full'>
                <button
                  type='button'
                  aria-pressed={on}
                  disabled={!on && disabled}
                  onClick={() => onPick(pick)}
                  className={`flex w-full items-center gap-3 rounded-lg border p-2 text-left transition disabled:opacity-40 ${
                    on ? 'border-primary' : 'border-line-soft hover:bg-sunken'
                  }`}
                >
                  <CoverImage
                    src={pick.coverSrc}
                    alt=''
                    width={36}
                    height={54}
                    // 표지가 없거나 못 불러오면 같은 크기 자리를 남긴다 — 비면 행 정렬이 흔들린다
                    fallback={
                      <span className='block h-13.5 w-9 shrink-0 rounded-sm bg-sunken' />
                    }
                    className='book-cover h-13.5 w-9 shrink-0 object-cover'
                  />
                  <span className='min-w-0 flex-1'>
                    <span className='block truncate text-sm font-medium text-text-strong'>
                      {pick.book.title}
                    </span>
                    <span className='block truncate text-xs text-text-subtle'>
                      {pick.book.author}
                    </span>
                  </span>
                  {on && (
                    <Check aria-hidden='true' className='size-4 text-primary' />
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {page && page.count > 1 && (
        <nav
          aria-label='도서 검색 결과 페이지'
          className='mt-4 flex items-center justify-center gap-3'
        >
          <Button
            type='button'
            size='sm'
            variant='outline'
            disabled={isLoading || page.number === 1}
            onClick={() => void loadPage(page.query, page.number - 1)}
          >
            <ChevronLeft aria-hidden='true' />
            이전
          </Button>
          <span
            aria-live='polite'
            className='text-xs text-text-subtle tabular-nums'
          >
            {page.number} / {page.count}페이지
          </span>
          <Button
            type='button'
            size='sm'
            variant='outline'
            disabled={isLoading || page.number === page.count}
            onClick={() => void loadPage(page.query, page.number + 1)}
          >
            다음
            <ChevronRight aria-hidden='true' />
          </Button>
        </nav>
      )}
    </div>
  );
};

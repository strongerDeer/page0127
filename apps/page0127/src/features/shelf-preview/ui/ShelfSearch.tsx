'use client';

import { useState } from 'react';

import { Button, CoverImage, Input } from '@repo/ui';
import { Check, Search } from 'lucide-react';

import { useBookSearch } from '@/features/book/api/useBookSearch';
import { BookSearchPagination } from '@/features/book/ui/BookSearchPagination';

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
  const [requestedQuery, setRequestedQuery] = useState('');
  const {
    books,
    isLoading,
    resultQuery,
    currentPage,
    hasNext,
    needsCheck,
    error,
    search,
    goToPage,
    checkMore,
  } = useBookSearch({
    pageSize: RESULTS_PER_PAGE,
    includeCatalog,
    mergeCatalog: includeCatalog,
    lookupIsbn: false,
    reportSearch: false,
  });
  const term = query.trim();
  const loading = isLoading && requestedQuery === term;
  const showResults = !!term && term === resultQuery;
  const results = showResults ? books.map(fromProviderBook) : [];

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!term || loading) return;
    setRequestedQuery(term);
    void search(term);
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
        <Button type='submit' variant='outline' disabled={loading}>
          <Search aria-hidden='true' className='size-4' />
          찾기
        </Button>
      </form>

      <div
        aria-live='polite'
        className={`mt-3 ${centered ? 'text-center' : ''}`}
      >
        {loading && <p className='text-sm text-text-subtle'>찾는 중…</p>}
        {showResults && !loading && error && (
          <p role='alert' className='text-sm text-text-subtle'>
            {error}
          </p>
        )}
        {showResults &&
          !loading &&
          !needsCheck &&
          !error &&
          results.length === 0 && (
            <p className='text-sm text-text-subtle'>검색 결과가 없어요.</p>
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

      {showResults && (currentPage > 1 || hasNext || needsCheck) && (
        <BookSearchPagination
          compact
          loading={loading}
          currentPage={currentPage}
          hasNext={hasNext}
          needsCheck={needsCheck}
          failed={!!error}
          onPageChange={goToPage}
          onCheckMore={checkMore}
        />
      )}
    </div>
  );
};

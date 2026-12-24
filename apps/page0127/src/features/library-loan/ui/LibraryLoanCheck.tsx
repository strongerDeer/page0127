'use client';

import { useState } from 'react';

import Link from 'next/link';

import { Button } from '@repo/ui';

import {
  LOAN_LIBRARY,
  type LoanStatus,
  summarizeLoans,
} from '../model/loanStatus';

import type { Book } from '@/entities/book';

type ResultProps = {
  books: Book[];
  results: Record<string, LoanStatus>;
  bookHref: (book: Book) => string;
};

export const LibraryLoanResult = ({
  books,
  results,
  bookHref,
}: ResultProps) => {
  const { available, loaned, missing, unknown } = summarizeLoans(
    books,
    results
  );
  const list = (label: string, items: Book[]) =>
    items.length > 0 && (
      <div className='mt-3'>
        <h3 className='text-sm font-medium text-text-strong'>{label}</h3>
        <ul className='mt-1 space-y-1 text-sm'>
          {items.map((book) => (
            <li key={book.id}>
              <Link href={bookHref(book)} className='underline'>
                {book.title}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    );

  return (
    <>
      <p className='font-medium text-text-strong'>
        지금 빌릴 수 있는 책 {available.length}권
      </p>
      <p className='mt-1 text-xs text-text-body'>
        {LOAN_LIBRARY.name} · 어제 기준
        {missing > 0 && ` · 소장 안 함 ${missing}권`}
        {unknown > 0 && ` · 확인 못 함 ${unknown}권`}
      </p>
      {list('대출 가능', available)}
      {list('대출 중', loaned)}
    </>
  );
};

type State =
  | { step: 'idle' | 'loading' | 'error' }
  | { step: 'done'; results: Record<string, LoanStatus> };

export const LibraryLoanCheck = ({
  books,
  bookHref,
}: Omit<ResultProps, 'results'>) => {
  // 버튼을 누를 때만 부른다 — 서재를 열 때마다 API 호출량을 쓰지 않게
  const [state, setState] = useState<State>({ step: 'idle' });

  const check = async () => {
    setState({ step: 'loading' });
    try {
      const res = await fetch('/api/library/loan-status');
      if (!res.ok) throw new Error(String(res.status));
      const { results } = await res.json();
      setState({ step: 'done', results });
    } catch {
      setState({ step: 'error' });
    }
  };

  return (
    <div className='mb-4 rounded-2xl bg-card p-4'>
      <div className='flex flex-wrap items-center gap-2'>
        {state.step !== 'done' && (
          <Button
            variant='secondary'
            size='sm'
            disabled={state.step === 'loading'}
            onClick={check}
          >
            {state.step === 'loading' ? '확인하는 중…' : '도서관에서 확인'}
          </Button>
        )}
        <a
          href={LOAN_LIBRARY.searchUrl}
          target='_blank'
          rel='noreferrer'
          className='ml-auto text-sm text-text-body underline'
        >
          실시간 상태는 도서관 검색에서
        </a>
      </div>
      <div aria-live='polite' className='mt-2 empty:hidden'>
        {state.step === 'error' && (
          <p className='text-sm text-text-body'>지금은 확인할 수 없어요.</p>
        )}
        {state.step === 'done' && (
          <LibraryLoanResult
            books={books}
            results={state.results}
            bookHref={bookHref}
          />
        )}
      </div>
    </div>
  );
};

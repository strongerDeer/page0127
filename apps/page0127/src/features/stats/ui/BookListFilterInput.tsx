'use client';

import { Input } from '@repo/ui';
import { Search, X } from 'lucide-react';

import { BookLoading } from '@/shared/ui/BookLoading';

type BookListFilterInputProps = {
  query: string;
  onSearchChange: (query: string) => void;
  pending: boolean;
};

export const BookListFilterInput = ({
  query,
  onSearchChange,
  pending,
}: BookListFilterInputProps) => (
  <div className='relative'>
    <Input
      type='text'
      value={query}
      onChange={(event) => onSearchChange(event.target.value)}
      placeholder='제목·저자·출판사로 검색'
      aria-label='서재에서 제목·저자·출판사로 검색'
      className='bg-card pr-10 pl-10 shadow-none'
    />
    <div className='pointer-events-none absolute inset-y-0 left-2 grid w-6 place-items-center'>
      <Search aria-hidden='true' className='size-4 text-text-subtle' />
      {pending && (
        <BookLoading
          label='서재에서 책을 찾는 중…'
          className='absolute inset-x-0 inset-y-2 bg-card'
          delayed
          iconOnly
        />
      )}
    </div>
    {query && (
      <button
        type='button'
        onClick={() => onSearchChange('')}
        aria-label='검색어 지우기'
        className='absolute right-3 top-1/2 -translate-y-1/2 text-text-subtle hover:text-text-strong'
      >
        <X aria-hidden='true' className='size-4' />
      </button>
    )}
  </div>
);

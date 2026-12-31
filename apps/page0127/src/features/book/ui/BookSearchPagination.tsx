'use client';

import { Button } from '@repo/ui';
import { ChevronLeft, ChevronRight } from 'lucide-react';

type BookSearchPaginationProps = {
  currentPage: number;
  hasNext: boolean;
  needsCheck: boolean;
  failed?: boolean;
  compact?: boolean;
  loading?: boolean;
  onPageChange: (page: number) => void;
  onCheckMore: () => void;
};

export const BookSearchPagination = ({
  currentPage,
  hasNext,
  needsCheck,
  failed,
  compact = false,
  loading = false,
  onPageChange,
  onCheckMore,
}: BookSearchPaginationProps) => (
  <div
    className={`flex flex-col items-center gap-2 ${compact ? 'pt-4' : 'pt-6'}`}
  >
    {(currentPage > 1 || hasNext) && (
      <nav
        aria-label={compact ? '도서 검색 결과 페이지' : '책 검색 페이지'}
        className='flex items-center gap-2'
      >
        <Button
          type='button'
          variant={compact ? 'outline' : 'ghost'}
          size={compact ? 'sm' : undefined}
          disabled={loading || currentPage === 1}
          onClick={() => onPageChange(currentPage - 1)}
        >
          <ChevronLeft aria-hidden />
          이전
        </Button>
        <span className='text-sm tabular-nums' aria-current='page'>
          {currentPage}쪽
        </span>
        <Button
          type='button'
          variant={compact ? 'outline' : 'ghost'}
          size={compact ? 'sm' : undefined}
          disabled={loading || !hasNext}
          onClick={() => onPageChange(currentPage + 1)}
        >
          다음
          <ChevronRight aria-hidden />
        </Button>
      </nav>
    )}
    {needsCheck && (
      <Button
        type='button'
        variant='outline'
        size={compact ? 'sm' : undefined}
        disabled={loading}
        onClick={onCheckMore}
      >
        {failed ? '검색 다시 시도' : '검색 결과 더 확인'}
      </Button>
    )}
  </div>
);

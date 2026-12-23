'use client';

import { useId } from 'react';

import { BookCover, Button, cn } from '@repo/ui';
import { Check } from 'lucide-react';

import type { ProviderBook } from '@/entities/book';

type BookSearchResultCardProps = {
  book: ProviderBook;
  onSelect: (book: ProviderBook) => void;
  /** 이미 내 서재에 있는 책 — 표시만 한다(재독일 수 있어 담기는 그대로) */
  isOwned?: boolean;
  /** 일괄 선택을 지원하지 않는 책 추가 화면의 직접 등록 도서 */
  addOnTitle?: boolean;
  /** 여러 권 한 번에 담기 — 주면 앞에 체크박스가 생긴다(서점 결과에만) */
  selection?: {
    checked: boolean;
    onToggle: () => void;
    disabled?: boolean;
  };
};

/**
 * 도서 검색 결과 행
 *
 * 디자인:
 * - 검색 결과는 "고르는 면"이다 — 큰 카드 하나가 아니라 행 리스트로 훑게 한다
 *   (기존: 표지 크롭 + 저자 전체 나열 + 풀폭 버튼으로 결과 하나가 화면을 다 먹었다)
 * - 표지는 h-20, 판형은 크롭하지 않는다 (높이 고정, 너비 원본 비율)
 * - 필드: 제목 / (부제) / 저자 / 출판사·출간일 — 나머지는 등록 폼에서 본다
 * - 부제는 저자보다 한 단계 작게 둔다. 제목 덩어리로 묶어 읽히되 저자 줄과
 *   경쟁하지 않게 하려는 것이다. 부제가 없으면 줄 자체가 사라진다
 *   (알라딘에서 온 책은 부제가 제목에 합쳐져 있어 항상 없다).
 */
export const BookSearchResultCard = ({
  book,
  onSelect,
  isOwned = false,
  addOnTitle = false,
  selection,
}: BookSearchResultCardProps) => {
  const checkboxId = useId();
  const ownedStatusId = `${checkboxId}-owned`;
  const cover = (
    <BookCover src={book.coverImage} title={book.title} decorative size='sm' />
  );
  return (
    <article
      className={cn(
        'flex items-center gap-4 py-3.5',
        selection?.checked && 'bg-primary/5'
      )}
    >
      {selection && (
        <input
          id={checkboxId}
          type='checkbox'
          className='size-5 shrink-0 accent-primary'
          aria-label={`${book.title} 선택`}
          checked={selection.checked}
          disabled={selection.disabled}
          onChange={selection.onToggle}
        />
      )}
      {selection ? (
        <label
          htmlFor={checkboxId}
          className={cn('shrink-0', !selection.disabled && 'cursor-pointer')}
        >
          {cover}
        </label>
      ) : (
        cover
      )}

      <div className='min-w-0 flex-1'>
        <h3
          className={cn(
            'truncate text-base font-medium text-text-strong',
            selection?.checked && 'text-primary'
          )}
        >
          {selection ? (
            <>
              <label
                htmlFor={checkboxId}
                className={cn(
                  'block truncate md:hidden',
                  !selection.disabled && 'cursor-pointer'
                )}
              >
                {book.title}
              </label>
              <span className='hidden md:inline'>{book.title}</span>
            </>
          ) : addOnTitle ? (
            <button
              type='button'
              className='block w-full truncate text-left hover:underline focus-visible:outline-offset-[-2px]'
              onClick={() => onSelect(book)}
            >
              {book.title}
            </button>
          ) : (
            book.title
          )}
        </h3>
        {book.subTitle && (
          <p className='mt-0.5 truncate text-xs text-text-subtle'>
            {book.subTitle}
          </p>
        )}
        <p className='mt-0.5 truncate text-sm text-text-subtle'>
          {book.author}
        </p>
        <p className='mt-1 truncate text-xs text-text-subtle'>
          {book.publisher}
          {book.pubDate && ` · ${book.pubDate}`}
        </p>
      </div>

      <div className='flex shrink-0 flex-col items-end gap-1.5 md:flex-row md:items-center'>
        {isOwned && (
          <span
            id={ownedStatusId}
            className='inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium whitespace-nowrap text-primary'
          >
            <Check aria-hidden className='size-3' />
            서재에 있음
          </span>
        )}
        <Button
          type='button'
          size='sm'
          variant='outline'
          aria-describedby={isOwned ? ownedStatusId : undefined}
          onClick={() => onSelect(book)}
        >
          {isOwned ? '다시 추가' : '추가'}
        </Button>
      </div>
    </article>
  );
};

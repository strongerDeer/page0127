'use client';

import { useId, useState } from 'react';

import Link from 'next/link';

import { BookCover, SegmentedControl, SegmentedControlItem } from '@repo/ui';

import { toCoverSource } from '@/entities/book';

import type { BookRecommendation } from '@/entities/taste-analysis/types';

type RecommendedBook = Pick<
  BookRecommendation,
  'id' | 'title' | 'author' | 'cover_image' | 'provider_item_id' | 'reason'
> & {
  /** 보러 가기 — 도서 정보 또는 담기 화면. 서버에서 붙여 준다(attachRecommendationHrefs) */
  href?: string | null;
};

type Group = {
  key: 'match' | 'expand' | 'challenge';
  label: string;
  description: string;
  books: RecommendedBook[];
};

const GROUPS: Omit<Group, 'books'>[] = [
  {
    key: 'match',
    label: '맞춤',
    description: '지금까지 읽어 온 책들과 결이 비슷해서 골라 봤어요',
  },
  {
    key: 'expand',
    label: '확장',
    description: '좋아하는 영역과 맞닿아 있지만, 아직 안 읽어 본 결이에요',
  },
  {
    key: 'challenge',
    label: '챌린지',
    description: '지금까지는 잘 안 읽었지만, 이 책장이라면 좋아할 것 같아요',
  },
];

type RecommendationTabsProps = Record<Group['key'], RecommendedBook[]>;

/**
 * 다음에 읽을 책 — 맞춤·확장·챌린지를 탭 하나로.
 *
 * 왜 탭인가: 세 종류를 모두 펼치면(종류마다 여러 권 × 이유 100~150자) 결과 화면의 절반이 추천이 되어
 * 정작 성향과 근거가 묻힌다(2026-12-04 검토). 한 번에 한 종류만 보여 주고 나머지는 눌러서 본다.
 * 빈 종류는 탭에서 뺀다. 전부 비면 영역째 그리지 않는다.
 */
export const RecommendationTabs = (props: RecommendationTabsProps) => {
  const groups = GROUPS.map((g) => ({
    ...g,
    books: props[g.key] ?? [],
  })).filter((g) => g.books.length > 0);
  const [active, setActive] = useState(groups[0]?.key);
  const baseId = useId();
  const current = groups.find((g) => g.key === active) ?? groups[0];
  if (!current) return null;

  return (
    <div>
      {groups.length > 1 && (
        <SegmentedControl
          role='tablist'
          aria-label='추천 종류'
          className='mt-3 w-fit'
        >
          {groups.map((g) => (
            <SegmentedControlItem
              key={g.key}
              role='tab'
              id={`${baseId}-${g.key}`}
              aria-selected={g.key === current.key}
              aria-controls={`${baseId}-panel`}
              onClick={() => setActive(g.key)}
            >
              {g.label}
              <span className='text-xs opacity-70'>{g.books.length}</span>
            </SegmentedControlItem>
          ))}
        </SegmentedControl>
      )}
      <div
        id={`${baseId}-panel`}
        role={groups.length > 1 ? 'tabpanel' : undefined}
        aria-labelledby={
          groups.length > 1 ? `${baseId}-${current.key}` : undefined
        }
      >
        <p className='mt-3 text-sm break-keep text-text-subtle'>
          {current.description}
        </p>
        <ul className='mt-4 space-y-5'>
          {current.books.map((book) => (
            <li key={book.id} className='flex gap-4'>
              {/* 표지가 없으면 빈 상자를 세우지 않는다 */}
              {book.cover_image &&
                (book.href ? (
                  <Link href={book.href} tabIndex={-1} className='shrink-0'>
                    <BookCover
                      {...toCoverSource(book)}
                      title={book.title}
                      decorative
                      size='md'
                    />
                  </Link>
                ) : (
                  <BookCover
                    {...toCoverSource(book)}
                    title={book.title}
                    decorative
                    size='md'
                  />
                ))}
              <div className='min-w-0 flex-1'>
                <h3 className='font-semibold break-keep text-text-strong'>
                  {book.href ? (
                    <Link
                      href={book.href}
                      className='underline-offset-2 hover:text-primary hover:underline'
                    >
                      {book.title}
                    </Link>
                  ) : (
                    book.title
                  )}
                </h3>
                {book.author && (
                  <p className='text-sm text-text-subtle'>{book.author}</p>
                )}
                <p className='mt-1.5 text-sm leading-relaxed break-keep text-text-body'>
                  {book.reason}
                </p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
};

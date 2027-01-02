'use client';

import { useState, useTransition } from 'react';

import Link from 'next/link';

import {
  BookCover,
  Button,
  Dialog,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from '@repo/ui';
import { PenLine } from 'lucide-react';

import { toCoverSource } from '@/entities/book';

import type { RecommendationExclusion } from '@/entities/taste-analysis/model/recommendations';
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
    label: '성향 맞춤',
    description: '지금까지 읽어 온 책들과 결이 비슷해서 골라 봤어요',
  },
  {
    key: 'expand',
    label: '성향 확장',
    description: '좋아하는 영역과 맞닿아 있지만, 아직 안 읽어 본 결이에요',
  },
  {
    key: 'challenge',
    label: '챌린지',
    description: '지금까지는 잘 안 읽었지만, 이 책장이라면 좋아할 것 같아요',
  },
];

type RecommendationGroupsProps = Record<Group['key'], RecommendedBook[]> & {
  exclusions?: RecommendationExclusion[];
  onExclude?: (
    id: string,
    hide: boolean
  ) => Promise<{ ok: boolean; message?: string }>;
  actions?: Record<string, React.ReactNode>;
};

export const RecommendationGroups = (props: RecommendationGroupsProps) => {
  const [selected, select] = useState<Group['key']>();
  const [pending, startTransition] = useTransition();
  const [confirming, confirm] = useState<string>();
  const [failure, setFailure] = useState<string>();
  const { onExclude, exclusions = [] } = props;
  const group =
    GROUPS.find((g) => g.key === selected) ??
    GROUPS.find((g) => props[g.key].length) ??
    GROUPS[0];
  const update = (id: string, hide: boolean) => {
    if (!onExclude || pending) return;
    setFailure(undefined);
    startTransition(async () => {
      try {
        const result = await onExclude(id, hide);
        if (result.message) {
          setFailure(result.message);
          return;
        }
        if (result.ok) {
          confirm(undefined);
          return;
        }
      } catch {
        // Keep the existing recommendation visible if saving failed.
      }
      setFailure('저장하지 못했어요. 다시 시도해 주세요.');
    });
  };
  const error = failure && (
    <p role='alert' className='text-sm text-text-body'>
      {failure}
    </p>
  );
  return (
    <div className='mt-4'>
      <div
        role='group'
        aria-label='추천 유형'
        className='flex gap-1 rounded-xl bg-background p-1'
      >
        {GROUPS.map((g) => (
          <button
            key={g.key}
            type='button'
            aria-pressed={g.key === group.key}
            onClick={() => select(g.key)}
            className='min-h-10 flex-1 rounded-lg text-sm font-semibold text-text-body aria-pressed:bg-primary aria-pressed:text-white'
          >
            {g.label}
          </button>
        ))}
      </div>
      <p className='my-4 text-sm break-keep text-text-subtle'>
        {group.description}
      </p>
      {!props[group.key].length && (
        <p className='py-3 text-sm text-text-subtle'>
          이 유형의 추천을 모두 확인했어요.
        </p>
      )}
      <ul className='divide-y divide-line-soft'>
        {props[group.key].map((book) => (
          <RecommendedBookItem
            key={book.id}
            book={book}
            actions={
              (props.actions?.[book.id] || onExclude) && (
                <div className='mt-3 flex flex-wrap items-center gap-x-3 gap-y-2 text-xs font-semibold text-primary'>
                  {props.actions?.[book.id]}
                  {onExclude && (
                    <Dialog
                      open={confirming === book.id}
                      onOpenChange={(open) => {
                        if (!pending) {
                          setFailure(undefined);
                          confirm(open ? book.id : undefined);
                        }
                      }}
                    >
                      <DialogTrigger asChild>
                        <button
                          type='button'
                          disabled={pending}
                          className='inline-flex min-h-9 items-center gap-1 rounded-lg border border-line px-3 text-text-body'
                        >
                          <PenLine size={15} aria-hidden />
                          읽었어요
                        </button>
                      </DialogTrigger>
                      <DialogContent
                        aria-describedby={undefined}
                        className='gap-3 rounded-2xl p-5 sm:max-w-sm sm:p-6'
                      >
                        <DialogTitle className='pr-7 font-bold'>
                          다시 추천하지 않기
                        </DialogTitle>
                        <p className='mt-2 font-semibold break-keep'>
                          {book.title}
                        </p>
                        <p className='text-sm leading-relaxed break-keep text-text-body'>
                          이 책을 앞으로도 추천에서 제외할까요? 서재의 독서
                          기록은 그대로 유지돼요.
                        </p>
                        {error}
                        <div className='mt-2 flex flex-wrap justify-end gap-2'>
                          <Button
                            variant='ghost'
                            disabled={pending}
                            onClick={() => {
                              setFailure(undefined);
                              confirm(undefined);
                            }}
                          >
                            취소
                          </Button>
                          <Button
                            disabled={pending}
                            onClick={() => update(book.id, true)}
                          >
                            다시 추천하지 않기
                          </Button>
                        </div>
                      </DialogContent>
                    </Dialog>
                  )}
                </div>
              )
            }
          />
        ))}
      </ul>
      {onExclude && exclusions.length > 0 && (
        <details className='mt-4 border-t border-line-soft text-sm'>
          <summary className='cursor-pointer py-4 font-semibold'>
            추천에서 제외한 책 {exclusions.length}권
          </summary>
          {!confirming && error}
          <ul>
            {exclusions.map((book) => (
              <li
                key={book.id}
                className='flex items-center justify-between gap-3 py-2'
              >
                <span className='min-w-0 break-words'>
                  {book.title}
                  {book.author && (
                    <span className='block text-xs text-text-subtle'>
                      {book.author}
                    </span>
                  )}
                </span>
                <button
                  type='button'
                  disabled={pending}
                  className='min-h-10 shrink-0 font-semibold text-primary'
                  onClick={() => update(book.id, false)}
                >
                  되돌리기
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
};

const RecommendedBookItem = ({
  book,
  actions,
}: {
  book: RecommendedBook;
  actions?: React.ReactNode;
}) => (
  <li className='flex gap-4 py-4'>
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
      {book.author && <p className='text-sm text-text-subtle'>{book.author}</p>}
      <p className='mt-1.5 text-sm leading-relaxed break-keep text-text-body'>
        {book.reason}
      </p>
      {actions}
    </div>
  </li>
);

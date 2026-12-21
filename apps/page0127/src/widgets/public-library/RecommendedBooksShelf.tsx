'use client';

import { use, useEffect, useState } from 'react';

import dynamic from 'next/dynamic';

import { Button } from '@repo/ui';
import { Check, Copy } from 'lucide-react';
import { toast } from 'sonner';

import {
  bookendCategory,
  CATEGORY_SORT,
} from '@/features/stats/model/orderByCategory';
import { BookFeedGrid } from '@/features/stats/ui/BookFeedGrid';
import { ShelfControls } from '@/features/stats/ui/ShelfControls';

import { PublicBookShelf } from '@/widgets/book/ui/PublicBookShelf';

import { sortRecommendedShelf } from './model/recommendedShelf';
import {
  RECOMMENDATIONS_INTRO,
  RECOMMENDATIONS_TITLE,
} from './model/recommendedShelfView';

import type { RecommendedEntry } from './model/recommendedShelf';

const RecommendedBooksEditor = dynamic(
  () =>
    import('./RecommendedBooksEditor').then(
      ({ RecommendedBooksEditor }) => RecommendedBooksEditor
    ),
  { ssr: false }
);

type Props = {
  sharePath: string;
  entries: Promise<RecommendedEntry[]>;
  editRevision?: number;
};

export const RecommendedBooksShelf = ({
  sharePath,
  entries: entriesPromise,
  editRevision,
}: Props) => {
  const entries = use(entriesPromise);
  const [viewMode, setViewMode] = useState<'shelf' | 'feed'>('shelf');
  const [sortOption, setSortOption] = useState('created_at-desc');
  const [copyState, setCopyState] = useState<'idle' | 'copying' | 'copied'>(
    'idle'
  );
  const copied = copyState === 'copied';

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopyState('idle'), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const copyLink = async () => {
    if (copyState !== 'idle') return;
    setCopyState('copying');
    try {
      await navigator.clipboard.writeText(
        new URL(sharePath, window.location.origin).href
      );
      setCopyState('copied');
    } catch {
      setCopyState('idle');
      toast.error('주소를 복사하지 못했어요.');
    }
  };

  const sorted = sortRecommendedShelf(entries, sortOption);
  const CopyIcon = copied ? Check : Copy;

  return (
    <section aria-label={RECOMMENDATIONS_TITLE}>
      {/* 첫 행 책등이 들릴 때 위로 뜨는 말풍선 자리를 툴바 아래에 둔다. */}
      <div
        className={`${viewMode === 'shelf' ? 'mb-12' : 'mb-4'} flex flex-wrap items-center gap-x-4 gap-y-3`}
      >
        <p className='min-w-0 flex-1 break-keep text-sm text-text-body'>
          {RECOMMENDATIONS_INTRO}
        </p>
        <Button
          type='button'
          variant='outline'
          size='md'
          className='order-1 w-28 border-line text-text-strong active:bg-sunken motion-safe:active:scale-[.97] sm:order-2'
          aria-disabled={copyState !== 'idle'}
          onClick={copyLink}
        >
          <CopyIcon aria-hidden />
          {copied ? '복사 완료' : '주소 복사'}
        </Button>
        {editRevision !== undefined && (
          <RecommendedBooksEditor books={entries} revision={editRevision} />
        )}
        <span role='status' className='sr-only'>
          {copied ? '주소를 복사했어요.' : ''}
        </span>
        <div className='order-2 flex flex-wrap items-center gap-2 max-sm:w-full sm:order-1'>
          <ShelfControls
            wishlist
            viewMode={viewMode}
            onViewChange={setViewMode}
            sortOption={sortOption}
            onSortChange={setSortOption}
          />
        </div>
      </div>

      {entries.length === 0 ? (
        <p className='py-10 text-center text-sm text-text-body'>
          아직 담은 책이 없어요.
        </p>
      ) : viewMode === 'shelf' ? (
        <PublicBookShelf
          books={sorted.flatMap((entry) =>
            entry.editions.length ? entry.editions : [entry]
          )}
          bookHref={(book) => book.href}
          groupBy={sortOption === CATEGORY_SORT ? bookendCategory : undefined}
          compact
          physicalSpines
          naturalSpines
          deferOffscreenImages
        />
      ) : (
        <BookFeedGrid
          books={sorted}
          rankMap={new Map(entries.map(({ id, rank }) => [id, rank]))}
          bookHref={(book) => book.href}
          getEditions={(book) => book.editions}
          rankLabel='PICK'
        />
      )}
    </section>
  );
};

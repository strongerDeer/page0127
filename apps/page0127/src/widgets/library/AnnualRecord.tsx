import { useState, useTransition } from 'react';

import Link from 'next/link';
import { useRouter } from 'next/navigation';

import { BookCover, Dialog, DialogTrigger } from '@repo/ui';
import { ChevronRight } from 'lucide-react';

import {
  type Book,
  compareCompleted,
  type ReadingJourney,
  toCoverSource,
} from '@/entities/book';

import { ReadingJourneyCard } from '@/features/stats/ui/ReadingJourneyCard';

import { RecordBooks, RecordDialogContent } from './RecordBooks';

type Props = {
  year: number;
  completed: Book[];
  total: number;
  pages: number;
  journey?: ReadingJourney;
  root: string;
};

export const AnnualRecord = ({
  year,
  completed,
  total,
  pages,
  journey,
  root,
}: Props) => {
  const [facts, setFacts] = useState(false);
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [destination, setDestination] = useState<'books' | 'life'>('books');
  const lifeBooks = completed.filter(
    (book) => book.is_life_book && !book.is_masked
  );
  const select = (view: 'books' | 'life' | 'facts') => {
    if (view === 'facts') return setFacts(true);
    const query = new URLSearchParams({
      section: 'shelf',
      year: journey ? 'all' : String(year),
      collection: view,
    });
    setDestination(view);
    startTransition(() => router.push(root + '?' + query + '#library-tabs'));
  };
  return (
    <>
      {journey ? (
        <ReadingJourneyCard
          data={journey}
          completedTotal={total}
          pending={pending ? destination : undefined}
          onSelect={select}
        />
      ) : (
        <ReadingJourneyCard
          annual
          data={{
            totalBooks: total,
            totalPages: pages,
            lifeBookCount: lifeBooks.length,
          }}
          pending={pending ? destination : undefined}
          onSelect={select}
        />
      )}
      <Dialog open={facts} onOpenChange={setFacts}>
        <RecordDialogContent title='독서량 계산 기준'>
          <div className='space-y-3 pb-4 text-sm leading-relaxed text-text-body'>
            <p>
              책 한 권의 두께는 2cm로 보고, 종이 한 장은 두 쪽으로 계산해 세로로
              22.5cm씩 이었어요.
            </p>
            <p>
              {journey ? '지금까지' : year + '년에'} 읽은{' '}
              {pages.toLocaleString()}쪽을 한 쪽당 1분씩 읽으면 약{' '}
              {Math.round(pages / 60).toLocaleString()}시간이에요. 한 달은
              30일로 계산해요.
            </p>
          </div>
        </RecordDialogContent>
      </Dialog>
    </>
  );
};

export const YearAction = ({
  completed,
  reading,
  target,
  year,
  bookHref,
}: {
  completed: Book[];
  reading: Book[];
  target: number;
  year: number;
  bookHref: (b: Book) => string;
}) => {
  const met = completed.length >= target;
  const style =
    'inline-flex min-h-10 items-center gap-0.5 text-xs font-bold text-primary sm:text-sm';
  if (!met && !reading.length)
    return (
      <Link href='/books/add' className={style}>
        다음 책 고르기
        <ChevronRight size={14} />
      </Link>
    );
  const sorted = met
    ? [...completed].sort((a, b) => compareCompleted(a, b, 'desc'))
    : reading;
  return (
    <Dialog>
      <DialogTrigger asChild>
        <button type='button' className={style}>
          {met ? '달성 카드' : '완독 기록하기'}
          <ChevronRight size={14} aria-hidden />
        </button>
      </DialogTrigger>
      <RecordDialogContent title={met ? '목표 달성 카드' : '완독 기록하기'}>
        {met ? (
          <article className='my-3 space-y-3 rounded-2xl bg-linear-to-br from-teal-50 to-blue-50 px-4 py-7 text-center text-slate-800'>
            <p className='text-xs font-semibold text-teal-800'>
              page0127. · {year}년
            </p>
            <div className='flex justify-center gap-3 py-2'>
              {sorted.slice(0, 3).map((b) => (
                <BookCover
                  key={b.id}
                  {...toCoverSource(b)}
                  title={b.title}
                  size='xs'
                />
              ))}
            </div>
            <h3 className='text-2xl font-extrabold'>
              {completed.length}권 완독
            </h3>
            <p className='font-semibold'>
              {completed.length > target
                ? '목표 ' +
                  target +
                  '권을 넘어 ' +
                  (completed.length - target) +
                  '권 더 읽었어요!'
                : '올해 목표를 달성했어요!'}
            </p>
            <p className='text-sm'>
              {completed
                .reduce((n, b) => n + (b.page_count ?? 0), 0)
                .toLocaleString()}
              쪽 · 인생책 {completed.filter((b) => b.is_life_book).length}권
            </p>
          </article>
        ) : (
          <RecordBooks
            books={reading}
            bookHref={(b) => bookHref(b) + '/edit'}
          />
        )}
      </RecordDialogContent>
    </Dialog>
  );
};

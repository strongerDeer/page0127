import { useState } from 'react';

import { Dialog } from '@repo/ui';

import { ReadingJourneyCard } from '@/features/stats/ui/ReadingJourneyCard';

import { RecordBooks, RecordDialogContent } from './RecordBooks';

import type { Book } from '@/entities/book';

type Props = {
  year: number;
  completed: Book[];
  total: number;
  pages: number;
  bookHref: (book: Book) => string;
};

export const AnnualRecord = ({
  year,
  completed,
  total,
  pages,
  bookHref,
}: Props) => {
  const [view, setView] = useState<'books' | 'life' | 'facts' | null>(null);
  const lifeBooks = completed.filter(
    (book) => book.is_life_book && !book.is_masked
  );
  const books = view === 'life' ? lifeBooks : completed;
  return (
    <>
      <ReadingJourneyCard
        annual
        data={{
          totalBooks: total,
          totalPages: pages,
          lifeBookCount: lifeBooks.length,
        }}
        onSelect={setView}
      />
      <Dialog
        open={view !== null}
        onOpenChange={(open) => {
          if (!open) setView(null);
        }}
      >
        {view === 'facts' ? (
          <RecordDialogContent title='독서량 계산 기준'>
            <div className='space-y-3 pb-4 text-sm leading-relaxed text-text-body'>
              <p>
                책 한 권의 두께는 2cm로 보고, 종이 한 장은 두 쪽으로 계산해
                세로로 22.5cm씩 이었어요.
              </p>
              <p>
                {year}년에 읽은 {pages.toLocaleString()}쪽을 한 쪽당 1분씩
                읽으면 약 {Math.round(pages / 60).toLocaleString()}시간이에요.
                한 달은 30일로 계산해요.
              </p>
            </div>
          </RecordDialogContent>
        ) : (
          view && (
            <RecordDialogContent
              title={
                year +
                '년 ' +
                (view === 'life' ? '인생책' : '완독') +
                ' ' +
                books.length +
                '권'
              }
            >
              <RecordBooks
                books={books
                  .slice()
                  .sort((a, b) =>
                    (b.completed_date ?? '').localeCompare(
                      a.completed_date ?? ''
                    )
                  )}
                bookHref={bookHref}
              />
            </RecordDialogContent>
          )
        )}
      </Dialog>
    </>
  );
};

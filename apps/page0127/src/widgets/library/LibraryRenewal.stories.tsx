import { useState } from 'react';

import { expect, userEvent, within } from 'storybook/test';

import { createTestBook } from '@/entities/book/model/createTestBook';

import { BingoEntry } from './bingo/BingoEntry';
import { ReadingCalendar } from './ReadingCalendar';
import { Picker, type Shelf, ShelfBrowser } from './ShelfBrowser';
import { YearGoalStrip } from './YearGoalStrip';

import type { Meta, StoryObj } from '@storybook/nextjs-vite';

const ShelfPreview = () => {
  const [shelf, setShelf] = useState<Shelf>('reading');
  const [period, setPeriod] = useState('all');
  const reading = createTestBook({
    id: 'r',
    status: 'reading',
    start_date: '2026-12-26',
    title: '나무가 자라는 동안 우리가 놓친 것들',
    author: '김여름',
    category: '에세이',
  });
  return (
    <div className='mx-auto max-w-[1080px] space-y-6 px-5 py-5 md:px-7'>
      <YearGoalStrip
        completed={24}
        target={20}
        onOpenYear={() => {}}
        onSetGoal={() => {}}
      >
        <button className='flex min-h-16 items-center gap-3 rounded-xl border border-line-soft bg-card px-3 py-2.5 md:min-w-80'>
          <BingoEntry game={null} failed={false} />
        </button>
      </YearGoalStrip>
      <ShelfBrowser
        collections={{ completed: [], reading: [reading], want_to_read: [] }}
        shelf={shelf}
        onShelf={setShelf}
        showWishlist
        isOwner
        today='2027-01-01'
        bookHref={() => '/reader/r'}
        period={
          <Picker
            name='기간 선택'
            value={period}
            options={{ all: '전체 기간', '2026': '2026년' }}
            change={setPeriod}
          />
        }
      />
    </div>
  );
};
export default {
  title: 'Library/Renewal',
  component: ShelfPreview,
  parameters: { layout: 'fullscreen' },
} satisfies Meta<typeof ShelfPreview>;
export const ShelfAndGoal: StoryObj<typeof ShelfPreview> = {
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await expect(c.getByText('120%')).toBeVisible();
    await expect(c.getByText('문장 남기기')).toBeVisible();
    await userEvent.click(c.getByRole('button', { name: /^읽고 싶은 책/ }));
    await expect(c.getByRole('button', { name: '표지 보기' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    await userEvent.click(c.getByRole('button', { name: /완독 0/ }));
    await expect(c.getByRole('button', { name: '책등 보기' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    await userEvent.click(c.getByRole('button', { name: /읽는 중/ }));
    await expect(c.getByRole('button', { name: '목록 보기' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
  },
};

export const Calendar: StoryObj<typeof ShelfPreview> = {
  render: () => (
    <div className='mx-auto max-w-[1080px] px-5'>
      <ReadingCalendar
        year={2026}
        books={[
          createTestBook({
            completed_date: '2026-12-25',
            status: 'completed',
            title: '눈이 오는 날',
          }),
        ]}
        isOwner
        today='2026-12-31'
        bookHref={() => '/reader/b1'}
        notesPath='/reader?section=notes'
        savedCounts={{ '2026-12-25': 3 }}
        sentenceDraws={[
          {
            draw_date: '2026-12-25',
            sentence_id: 's1',
            book_title: '겨울',
            text: '첫눈이 오면 작은 길이 열린다.',
            author: null,
            translator: null,
            isbn: null,
            cover_image: null,
            page: 2,
          },
        ]}
      />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const day = canvas.getByRole('button', { name: /12월 25 일/ });
    await userEvent.click(day);
    await expect(
      canvas.getByRole('link', { name: /모은 문장 3개/ })
    ).toHaveAttribute(
      'href',
      '/reader?section=notes&date=2026-12-25#library-tabs'
    );
    await userEvent.click(
      canvas.getByRole('button', { name: '날짜 상세 닫기' })
    );
    await expect(day).toHaveAttribute('aria-pressed', 'false');
    await userEvent.click(day);
  },
};

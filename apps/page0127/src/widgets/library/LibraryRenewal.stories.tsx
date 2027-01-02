import { useState } from 'react';

import { expect, userEvent, waitFor, within } from 'storybook/test';

import { calculateBookStats } from '@/entities/book';
import { createTestBook } from '@/entities/book/model/createTestBook';
import { maskPrivateBooks } from '@/entities/book/model/maskPrivateBook';

import { BadgeSummary } from '@/features/badge/ui/BadgeSummary';
import { DailySentenceCard } from '@/features/daily-sentence/ui/DailySentenceCard';

import { BingoEntry } from './bingo/BingoEntry';
import { LibraryView } from './LibraryView';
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
        viewerId='story-shelf'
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
  beforeEach: () => {
    const clear = () => {
      for (const tab of ['completed', 'reading', 'want_to_read']) {
        localStorage.removeItem('page0127:shelf-mode:story-shelf:' + tab);
      }
    };
    clear();
    return clear;
  },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await expect(c.getByText('120%')).toBeVisible();
    await expect(c.getByText('문장 남기기')).toBeVisible();
    await userEvent.click(c.getByRole('button', { name: /^읽고 싶은 책/ }));
    await expect(c.getByRole('button', { name: '책등 보기' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    await userEvent.click(c.getByRole('button', { name: '표지 보기' }));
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
    await userEvent.click(c.getByRole('button', { name: /^읽고 싶은 책/ }));
    await expect(c.getByRole('button', { name: '표지 보기' })).toHaveAttribute(
      'aria-pressed',
      'true'
    );
    await userEvent.click(c.getByRole('button', { name: /읽는 중/ }));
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
            one_line_review: '마지막 장이 오래 남는다',
          }),
        ]}
        isOwner
        today='2026-12-31'
        bookHref={() => '/reader/b1'}
        notesPath='/reader?section=notes'
        todaySlot={<DailySentenceCard today={null} />}
        savedCounts={{ '2026-12-25': 3, '2026-12-24': 2 }}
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
    const today = canvas.getByRole('button', { name: /12월 31 일/ });
    await expect(today).toHaveAttribute('aria-current', 'date');
    await expect(today).toHaveAttribute('aria-pressed', 'false');
    await expect(
      canvas.queryByRole('button', { name: '날짜 상세 닫기' })
    ).toBeNull();
    const selector = canvas.queryByRole('combobox', { name: '월 선택' });
    if (selector) {
      await userEvent.selectOptions(selector, '11');
      await expect(selector).toHaveValue('11');
      await userEvent.selectOptions(selector, '12');
      await expect(
        canvas.getByRole('link', { name: '모은 문장 5개' })
      ).toHaveAttribute(
        'href',
        '/reader?section=notes&date=2026-12#library-tabs'
      );
      await expect(
        canvas.getByRole('link', { name: /25일 · 오늘의 문장/ })
      ).toHaveAttribute(
        'href',
        '/reader?section=notes&tab=daily&date=2026-12#library-tabs'
      );
    } else {
      await userEvent.click(
        canvas.getByRole('button', { name: '2026년 12월 달 선택' })
      );
      const months = within(
        await within(document.body).findByRole('dialog', {
          name: '2026년 월 선택',
        })
      );
      await userEvent.click(
        months.getByRole('button', { name: '12월, 완독 있음' })
      );
      await waitFor(() =>
        expect(within(document.body).queryByRole('dialog')).toBeNull()
      );
    }
    await userEvent.click(canvas.getByRole('button', { name: /12월 31 일/ }));
    await expect(
      canvas.getByRole('link', { name: '오늘의 문장 펼치기' })
    ).toHaveAttribute('href', '/sentence');
    await userEvent.click(canvas.getByRole('button', { name: /12월 31 일/ }));
    await expect(
      canvas.queryByRole('link', { name: '오늘의 문장 펼치기' })
    ).toBeNull();
    await userEvent.click(canvas.getByRole('button', { name: /12월 24 일/ }));
    await expect(
      canvas.getByRole('link', { name: '모은 문장 2개' })
    ).toHaveAttribute(
      'href',
      '/reader?section=notes&date=2026-12-24#library-tabs'
    );
    const day = canvas.getByRole('button', { name: /12월 25 일/ });
    await userEvent.click(day);
    await expect(canvas.getByText(/마지막 장이 오래 남는다/)).toBeVisible();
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

const StatisticsPreview = ({ annual = false }: { annual?: boolean }) => {
  const yearlyTrend = [4, 6, 8, 24].map((count, i) => ({
    year: 2023 + i,
    count,
  }));
  const [selected, setSelected] = useState(2026);
  const books = yearlyTrend.flatMap(({ year, count }) =>
    Array.from({ length: count }, (_, i) => {
      const month =
        year === 2026
          ? [
              1, 1, 2, 3, 3, 3, 5, 5, 6, 6, 7, 7, 7, 8, 9, 10, 10, 11, 11, 12,
              12, 12, 12, 12,
            ][i]
          : i + 1;
      const date = [
        year,
        String(month).padStart(2, '0'),
        String((i % 5) * 5 + 3).padStart(2, '0'),
      ].join('-');
      return createTestBook({
        id: date,
        isbn: date,
        title: ['바다', '겨울', '하루', '기록', '길'][(i + year - 2023) % 5],
        category: ['소설', '에세이', '인문학', '경제/경영', '소설'][i % 5],
        page_count: 190 + i * 10,
        rating: ([5, 4, 4, 3, 5, 4, 2] as const)[i % 7],
        is_life_book: i === 0,
        completed_date: date,
        completed_year: year,
      });
    })
  );
  const stats = calculateBookStats(books, null, 2026);
  const getYearStats = (year: number) => calculateBookStats(books, year, 2026);
  const estimatedHours = Math.round(stats.totalPages / 60);
  return (
    <div className='mx-auto max-w-[1080px] space-y-6 px-5 py-5 md:px-7'>
      <LibraryView
        section='stats'
        username='reader'
        isOwner
        isAllView={!annual}
        books={
          annual ? books.filter((b) => b.completed_year === selected) : books
        }
        allBooks={books}
        calendarBooks={books}
        currentYear={2026}
        selectedYear={selected}
        today='2026-12-31'
        availableYears={[2026, 2025, 2024, 2023]}
        stats={annual ? getYearStats(selected) : stats}
        getYearStats={getYearStats}
        currentYearStats={getYearStats(2026)}
        goalTarget={24}
        currentGoalTarget={24}
        onViewChange={(value) => setSelected(Number(value))}
        overallStats={{
          yearlyTrend,
          ratingDistribution: stats.ratingReading.map((r) => ({
            ...r,
            percentage: (100 * r.count) / books.length,
          })),
          journey: {
            totalBooks: books.length,
            totalPages: stats.totalPages,
            lifeBookCount: stats.lifeBookCount,
            lifeBookRate: (100 * stats.lifeBookCount) / books.length,
            readingSince: '2023-01-03',
            readingYears: 3,
            averagePagesPerDay: stats.totalPages / 1458,
            estimatedHours,
            estimatedDays: Math.round(estimatedHours / 24),
          },
        }}
        badgeSlot={
          <BadgeSummary
            username='reader'
            isOwner
            books={books}
            readingGoal={null}
            firstTasteAnalysisAt={null}
          />
        }
      />
    </div>
  );
};

export const Statistics: StoryObj<typeof ShelfPreview> = {
  parameters: { nextjs: { appDirectory: true } },
  render: () => <StatisticsPreview />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    for (const name of [
      '연도별 완독 추이',
      '2026년 월별 완독',
      '독서 캘린더',
      '지금까지 독서 균형',
      '평점 분포',
    ]) {
      await expect(
        await c.findByRole('heading', { name }, { timeout: 5000 })
      ).toBeVisible();
    }
    await expect(
      window.innerWidth > 760
        ? c.getByRole('list', { name: '획득한 배지 책장' })
        : c.getByRole('link', { name: /배지 책장/ })
    ).toBeVisible();
    await userEvent.click(c.getByRole('button', { name: '다음 달' }));
    await expect(
      c.getByRole('combobox', { name: '월 선택' })
    ).toHaveDisplayValue('2027년 1월');
    await expect(
      c.getByRole('heading', { name: '2027년 월별 완독' })
    ).toBeVisible();
    await expect(c.getByText('지금까지의 기록')).toBeVisible();
    await userEvent.click(c.getByRole('button', { name: '이전 달' }));
    await expect(
      c.getByRole('combobox', { name: '월 선택' })
    ).toHaveDisplayValue('2026년 12월');
    for (const month of [3, 12]) {
      const bar = c.getByRole('button', {
        name: new RegExp('^' + month + '\\s*월, .*캘린더에서 보기'),
      });
      await userEvent.click(bar);
      await expect(bar).toHaveAttribute('aria-pressed', 'true');
      await expect(
        c.getByRole('combobox', { name: '월 선택' })
      ).toHaveDisplayValue('2026년 ' + month + '월');
    }
    await userEvent.click(c.getByRole('button', { name: '전체 5권 보기' }));
    const page = within(document.body);
    const dialog = await page.findByRole('dialog', {
      name: '2026년 12월 완독 5권',
    });
    await expect(within(dialog).getAllByRole('link')).toHaveLength(5);
    await expect(within(dialog).getAllByRole('link')[0]).toHaveAttribute(
      'href',
      '/reader/2026-12-23'
    );
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(page.queryByRole('dialog')).toBeNull());
  },
};

export const Annual: StoryObj<typeof ShelfPreview> = {
  parameters: { nextjs: { appDirectory: true } },
  render: () => <StatisticsPreview annual />,
  play: async ({ canvasElement }) => {
    const c = within(canvasElement),
      page = within(document.body);
    const summary = within(
      c.getByRole('heading', { name: '2026년 독서 기록' }).closest('section')!
    );
    await expect(summary.getByText('예상 독서 시간')).toBeVisible();
    await expect(summary.getByText('122')).toBeVisible();
    await expect(summary.getByText('쌓으면 48cm')).toBeVisible();
    for (const name of ['완독', '인생책'])
      await expect(summary.getByRole('button', { name })).toBeVisible();
    await userEvent.click(summary.getByRole('button', { name: '읽은 쪽수' }));
    const dialog = within(
      await page.findByRole('dialog', { name: '독서량 계산 기준' })
    );
    await waitFor(() => expect(dialog.getByText(/7,320쪽/)).toBeVisible());
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(page.queryByRole('dialog')).toBeNull());
    await userEvent.click(c.getByRole('button', { name: '달성 카드' }));
    const reward = await page.findByRole('dialog', { name: '목표 달성 카드' });
    await waitFor(() => expect(reward).toBeVisible());
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(page.queryByRole('dialog')).toBeNull());
    await userEvent.click(c.getByRole('button', { name: '다음 달' }));
    await expect(
      c.getByRole('heading', { name: '2027년 독서 기록' })
    ).toBeVisible();
    await expect(
      c.getByRole('heading', { name: '2027년 월별 완독' })
    ).toBeVisible();
    await userEvent.click(c.getByRole('button', { name: '이전 달' }));
    await expect(
      c.getByRole('heading', { name: '2026년 독서 기록' })
    ).toBeVisible();
  },
};

export const BusyDay: StoryObj<typeof ShelfPreview> = {
  render: () => {
    const date = '2026-12-25';
    const books = Array.from({ length: 4 }, (_, i) =>
      createTestBook({ title: '책 ' + (i + 1), completed_date: date })
    );
    const masked = maskPrivateBooks(
      [
        createTestBook({
          title: '가린 제목',
          completed_date: date,
          is_public: false,
        }),
      ],
      'reader'
    );
    return (
      <ReadingCalendar
        year={2026}
        books={[...books, ...masked]}
        today={date}
        isOwner={false}
        bookHref={(book) => '/reader/' + book.id}
      />
    );
  },
  play: async ({ canvasElement }) => {
    const c = within(canvasElement);
    await userEvent.click(c.getByRole('button', { name: /12월 25 일/ }));
    const day = within(c.getByRole('complementary'));
    await userEvent.click(day.getByRole('button', { name: '전체 5권 보기' }));
    const dialog = within(
      await within(document.body).findByRole('dialog', {
        name: '2026년 12월 25일 완독 5권',
      })
    );
    await expect(dialog.getAllByRole('link')).toHaveLength(4);
    await waitFor(() => expect(dialog.getByText('비공개 도서')).toBeVisible());
    await expect(dialog.queryByText('가린 제목')).toBeNull();
  },
};

'use client';

import { type ComponentProps, type ReactNode, useState } from 'react';

import { getInitialCalendarMonth } from '@/entities/book';

import { MonthlyReadingCard } from './MonthlyReadingCard';
import { type CalendarView, ReadingCalendar } from './ReadingCalendar';

type ReadingRecordProps = {
  /** 캘린더에 그대로 넘길 것 — 연·월(view)은 여기서 들고 있으므로 빼고 받는다 */
  calendar: Omit<
    ComponentProps<typeof ReadingCalendar>,
    'view' | 'onViewChange'
  >;
  /** 달마다 완독 권수 — 1월부터 12개 */
  monthlyCounts: readonly number[];
  onYearChange: (next: CalendarView) => void;
  /** 전체 기간에는 월별 막대 앞에 연도별 추이를 함께 보여 준다. */
  leftCard?: ReactNode;
  /** 두 칸 위에 붙는 줄 — 전체 보기에서 고른 해를 보고 있을 때 '← 연도별' 버튼 */
  pairHeader?: ReactNode;
  /** 달력 아래 독서 균형과 평점 분포 */
  ratingCard: ReactNode;
};

/**
 * 기록 묶음 — 연도별·월별 완독 → 독서 캘린더 → 독서 균형·평점 분포.
 *
 * 캘린더와 월별 막대는 서로 형제라 "지금 보는 달"을 한쪽이 혼자 들고 있으면 다른 쪽이 바꿀 수 없다.
 * 그래서 그 상태를 둘의 가장 가까운 부모인 여기로 끌어올렸다(lifting state up).
 * 캘린더는 view/onViewChange 를 받는 제어 컴포넌트, 막대는 값을 보여 주고 고르기만 한다.
 * 연도 탭이 바뀌면 부모가 key 를 바꿔 이 컴포넌트를 새로 만든다(처음 달 다시 계산).
 */
export const ReadingRecord = ({
  calendar,
  monthlyCounts,
  onYearChange,
  leftCard,
  pairHeader,
  ratingCard,
}: ReadingRecordProps) => {
  const { books, year, today } = calendar;
  const barYear = year;
  const [view, setView] = useState<CalendarView>(() => ({
    year,
    month: calendar.initialMonth ?? getInitialCalendarMonth(books, year, today),
  }));

  const thisMonth = today.startsWith(`${barYear}-`)
    ? Number(today.slice(5, 7))
    : undefined;

  const handleSelectMonth = (month: number) => {
    setView({ year: barYear, month });
    // 달력 머리가 화면 위로 지나갔으면 바뀐 달을 보여 준다
    const target = document.getElementById('reading-calendar');
    if (target && target.getBoundingClientRect().top < 0) {
      const reduce = window.matchMedia(
        '(prefers-reduced-motion: reduce)'
      ).matches;
      target.scrollIntoView({
        behavior: reduce ? 'auto' : 'smooth',
        block: 'start',
      });
    }
  };

  return (
    <>
      {pairHeader}
      <div
        className={
          leftCard ? 'grid items-stretch gap-5 lg:grid-cols-2' : 'grid gap-5'
        }
      >
        {leftCard}
        <MonthlyReadingCard
          year={barYear}
          counts={monthlyCounts}
          annualBookCount={calendar.annualBookCount}
          selectedMonth={view.year === barYear ? view.month : undefined}
          thisMonth={thisMonth}
          onSelect={handleSelectMonth}
        />
      </div>
      <ReadingCalendar
        {...calendar}
        view={view}
        onViewChange={(next) => {
          if (next.year === year) setView(next);
          else onYearChange(next);
        }}
      />
      {ratingCard}
    </>
  );
};

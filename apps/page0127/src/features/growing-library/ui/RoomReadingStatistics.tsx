import { useState } from 'react';

import { SelectItem } from '@repo/ui';

import { OverallDistribution } from '@/features/stats/ui/OverallDistribution';
import { ReadingBalanceCard } from '@/features/stats/ui/ReadingBalanceCard';
import { ReadingJourneyCard } from '@/features/stats/ui/ReadingJourneyCard';
import { YearlyTrendChart } from '@/features/stats/ui/YearlyTrendChart';

import { RoomSelect } from './RoomSelect';

import type { RoomReadingData } from '../model/roomReadingData';

const title = 'text-base font-semibold text-text-strong';

export const RoomReadingStatistics = ({
  data,
  year,
}: {
  data: RoomReadingData;
  year: number;
}) => {
  const [selectedYear, setSelectedYear] = useState<number | null>(null);
  const selection = data.years.find((item) => item.year === selectedYear);
  const maxMonth = Math.max(1, ...(selection?.monthly ?? []));

  return (
    <div className='grid gap-6 divide-y divide-line-soft'>
      <section aria-labelledby='room-reading-totals' className='space-y-4 pb-5'>
        <h3 id='room-reading-totals' className={title}>
          지금까지의 기록
        </h3>
        {data.scope === 'public' && (
          <p className='text-xs text-text-subtle'>
            상세 통계는 공개한 책 기준이에요.
          </p>
        )}
        <ReadingJourneyCard
          data={data.overall.journey}
          completedTotal={data.lifetimeCount}
          compact
        />
      </section>

      <section aria-labelledby='room-reading-trend' className='space-y-3 pb-5'>
        <div className='flex flex-wrap items-center justify-between gap-2'>
          <h3 id='room-reading-trend' className={title}>
            {selection ? `${selection.year}년 월별 완독` : '연도별 완독 추이'}
          </h3>
          {data.years.length > 0 && (
            <RoomSelect
              aria-label='독서 기록 기간'
              value={selectedYear?.toString() ?? 'all'}
              onValueChange={(value) =>
                setSelectedYear(value === 'all' ? null : Number(value))
              }
              className='min-h-9 text-sm'
            >
              <SelectItem value='all'>전체</SelectItem>
              {data.years.map(({ year }) => (
                <SelectItem key={year} value={year.toString()}>
                  {year}년
                </SelectItem>
              ))}
            </RoomSelect>
          )}
        </div>
        {selection ? (
          <ol
            className='grid grid-cols-12 gap-1'
            aria-label={`${selection.year}년 월별 완독 권수`}
          >
            {selection.monthly.map((count, i) => (
              <li
                key={i}
                className='grid grid-rows-[1rem_5rem_1rem] items-end gap-1 text-center text-[10px] text-text-subtle tabular-nums'
              >
                <span aria-label={`${i + 1}월 ${count}권`}>{count || '·'}</span>
                <span
                  aria-hidden
                  className='mx-auto mb-0.5 w-2.5 rounded-t-sm bg-primary'
                  style={{ height: count ? `${(100 * count) / maxMonth}%` : 1 }}
                />
                <span aria-hidden>{i + 1}</span>
              </li>
            ))}
          </ol>
        ) : (
          <YearlyTrendChart
            data={data.overall.yearlyTrend}
            goals={data.goals}
            onYearClick={setSelectedYear}
            year={year}
            compact
          />
        )}
      </section>

      <section
        aria-labelledby='room-rating-distribution'
        className='space-y-3 pb-5'
      >
        <h3 id='room-rating-distribution' className={title}>
          {selection ? `${selection.year}년 평점 분포` : '평점 분포'}
        </h3>
        <p className='text-xs text-text-subtle'>
          인생책의 별점도 해당 점수에 포함돼요.
        </p>
        <OverallDistribution
          ratings={selection?.ratings ?? data.ratings}
          showEmptyRatings
        />
      </section>

      <ReadingBalanceCard balance={data.balance} compact />
    </div>
  );
};

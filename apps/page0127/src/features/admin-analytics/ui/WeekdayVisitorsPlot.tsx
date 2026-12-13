import { CalendarDays } from 'lucide-react';

import { type DateRange, shortDate } from '@/shared/lib/admin/dateRange';

import type { WeekdayAverage } from '../lib/insights';

const formatAverage = (value: number) =>
  value.toLocaleString('ko-KR', {
    maximumFractionDigits: 1,
    useGrouping: false,
  });

export const WeekdayVisitorsPlot = ({
  weekdays,
  range,
}: {
  weekdays: WeekdayAverage[];
  range: DateRange | null;
}) => {
  const peak = Math.max(0, ...weekdays.map(({ avg }) => avg));
  const days = weekdays.reduce((sum, { count }) => sum + count, 0);
  const showCounts = weekdays.some(({ count }) => count > 1);
  const dailyAverage =
    days > 0
      ? weekdays.reduce((sum, { avg, count }) => sum + avg * count, 0) / days
      : 0;
  const scale = peak || 1;

  return (
    <section className='min-w-0 rounded-lg border border-line p-4'>
      <h3 className='flex items-center gap-2 text-sm font-medium'>
        <CalendarDays aria-hidden className='size-4 text-text-subtle' />
        요일별 방문자
      </h3>
      <div className='mt-1 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-xs'>
        <p className='text-text-subtle'>
          국내 방문자 하루 평균(명)
          {range && (
            <>
              {' · '}
              <time dateTime={range.from}>{shortDate(range.from)}</time>
              {range.from !== range.to && (
                <>
                  {'–'}
                  <time dateTime={range.to}>{shortDate(range.to)}</time>
                </>
              )}
            </>
          )}
        </p>
        {days > 0 && (
          <p className='flex items-center gap-1.5 font-medium text-primary tabular-nums'>
            <span
              aria-hidden
              className='w-3 border-t-2 border-dashed border-current'
            />
            전체 일평균 {formatAverage(dailyAverage)}명
          </p>
        )}
      </div>
      {weekdays.length === 0 ? (
        <p className='mt-3 text-xs text-text-subtle'>
          아직 집계가 끝난 날이 없어요.
        </p>
      ) : (
        <div className='relative isolate mt-8'>
          <div
            aria-hidden
            className='pointer-events-none absolute inset-x-0 top-0 -z-10 h-24 border-y border-line'
          >
            <div className='absolute inset-x-0 top-1/2 border-t border-dashed border-line' />
            <div
              className='absolute inset-x-0 border-t-2 border-dashed border-primary/60'
              style={{ top: `${(1 - dailyAverage / scale) * 100}%` }}
            />
          </div>
          <ul
            role='list'
            className='grid auto-cols-fr grid-flow-col text-center tabular-nums'
          >
            {weekdays.map(({ day, label, avg, count }) => {
              const isPeak = peak > 0 && avg === peak;
              const average = formatAverage(avg);
              return (
                <li key={day} className='min-w-0'>
                  <span className='sr-only'>
                    {label}요일 평균 {average}명, 집계 {count}일
                  </span>
                  <div aria-hidden className='relative h-24'>
                    <div
                      className='absolute inset-x-0 flex translate-y-1 flex-col items-center gap-1'
                      style={{ bottom: `${(avg / scale) * 100}%` }}
                    >
                      <span
                        className={`text-xs font-semibold leading-none ${isPeak ? 'text-emerald-800 dark:text-emerald-300' : 'text-text-strong'}`}
                      >
                        {average}
                      </span>
                      <span
                        className={`size-2.5 rounded-full ring-2 ring-background ${isPeak ? 'bg-emerald-600 dark:bg-emerald-400' : 'bg-primary'}`}
                      />
                    </div>
                  </div>
                  <div aria-hidden className='mt-2 text-xs font-medium'>
                    {label}
                  </div>
                  {showCounts && (
                    <div
                      aria-hidden
                      className='mt-0.5 text-[11px] text-text-subtle'
                    >
                      {count}일
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
};

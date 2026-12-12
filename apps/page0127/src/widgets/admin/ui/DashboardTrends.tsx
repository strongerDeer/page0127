import { ChartNoAxesCombined } from 'lucide-react';

import {
  changeRate,
  type DateRange,
  shortDate,
} from '@/shared/lib/admin/dateRange';
import { AdminMetricHelp } from '@/shared/ui/AdminMetricHelp';

import { sumPoints } from '@/features/admin-overview/lib/trend';
import { TrendBars } from '@/features/admin-overview/ui/TrendBars';

import type { AdminTrends } from '@/features/admin-overview/api/getTrends';
import type { ComponentProps } from 'react';

export const DashboardTrends = ({
  range,
  trends,
  markers,
}: {
  range: DateRange;
  trends: AdminTrends;
  markers?: ComponentProps<typeof TrendBars>['markers'];
}) => {
  const { comparison } = trends;
  const change = (key: 'visitors' | 'signups' | 'books') => {
    if (!comparison) return null;
    const rate = changeRate(comparison.current[key], comparison.previous[key]);
    return rate === null ? null : Math.round(rate * 100);
  };

  return (
    <section id='trend' className='scroll-mt-4'>
      <div className='mb-3 flex flex-wrap items-center justify-between gap-x-3 gap-y-1'>
        <div className='flex flex-wrap items-center gap-x-2 gap-y-1'>
          <h2 className='flex items-center gap-2 text-sm font-semibold'>
            <ChartNoAxesCombined
              aria-hidden
              className='size-4 text-neutral-500 dark:text-neutral-400'
            />
            주요 추이
          </h2>
          <span className='text-xs text-text-subtle tabular-nums'>
            <time dateTime={range.from}>{shortDate(range.from)}</time>
            {range.from !== range.to && (
              <>
                {' '}
                ~ <time dateTime={range.to}>{shortDate(range.to)}</time>
              </>
            )}
          </span>
        </div>
        <div className='ml-auto flex items-center gap-1.5'>
          {range.includesToday && (
            <span className='text-xs font-medium text-text-subtle'>
              오늘 집계 중
            </span>
          )}
          <AdminMetricHelp>
            <p>로그인 회원 기준이며 운영자 활동은 제외해요.</p>
            <p className='mt-1'>
              앞 기간과 비교할 때는 집계가 끝난 날짜끼리 같은 일수로 비교해요.
            </p>
          </AdminMetricHelp>
        </div>
      </div>
      <div className='grid gap-3 lg:grid-cols-3'>
        <TrendBars
          title='일별 로그인 회원'
          icon='visits'
          markers={markers}
          unit='명'
          points={trends.visitors}
          summary={`하루 평균 ${(sumPoints(trends.visitors) / trends.visitors.length).toFixed(1)}명`}
          change={change('visitors')}
        />
        <TrendBars
          title='가입'
          icon='signups'
          markers={markers}
          unit='명'
          points={trends.signups}
          summary={`합계 ${sumPoints(trends.signups)}명`}
          change={change('signups')}
        />
        <TrendBars
          title='책 등록'
          icon='books'
          markers={markers}
          unit='권'
          points={trends.books}
          summary={`합계 ${sumPoints(trends.books)}권`}
          change={change('books')}
        />
      </div>
    </section>
  );
};

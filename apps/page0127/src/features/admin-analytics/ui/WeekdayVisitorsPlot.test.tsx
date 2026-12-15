import { renderToStaticMarkup } from 'react-dom/server';

import { describe, expect, it } from 'vitest';

import { comparableRange, parseDateRange } from '@/shared/lib/admin/dateRange';

import {
  fillDaily,
  weekdayAverages,
  weekdayDailyReportRange,
} from '../lib/insights';
import { WeekdayVisitorsPlot } from './WeekdayVisitorsPlot';

const now = new Date('2026-12-13T04:00:00Z');

describe('WeekdayVisitorsPlot', () => {
  it('일요일에 최근 1주를 보면 지난 일요일부터 토요일까지 표시하고 집계 일수는 숨긴다', () => {
    const range = comparableRange(
      weekdayDailyReportRange(parseDateRange({ range: '7d' }, now))
    )!;
    const weekdays = weekdayAverages(
      fillDaily(
        {
          rows: [
            { raw: ['20261206'], labels: ['12/06'], values: [7] },
            { raw: ['20261213'], labels: ['12/13'], values: [99] },
          ],
        },
        range
      )
    );
    const html = renderToStaticMarkup(
      <WeekdayVisitorsPlot weekdays={weekdays} range={range} />
    );

    expect(weekdays.map(({ label }) => label)).toEqual([
      '일',
      '월',
      '화',
      '수',
      '목',
      '금',
      '토',
    ]);
    expect(html).toContain('일요일 평균 7명');
    expect(html).toContain('전체 일평균 1명');
    expect(html).not.toContain('>1일<');
  });

  it('두 번 이상 집계된 요일이 있으면 요일별 집계 일수를 표시한다', () => {
    const range = parseDateRange(
      { range: 'custom', from: '2026-11-29', to: '2026-12-06' },
      now
    );
    const weekdays = weekdayAverages(fillDaily({ rows: [] }, range));
    const html = renderToStaticMarkup(
      <WeekdayVisitorsPlot weekdays={weekdays} range={range} />
    );

    expect(html).toContain('>2일<');
    expect(html).toContain('>1일<');
  });
});

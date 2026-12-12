'use client';

import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

import { adminInk } from '@/shared/lib/admin/adminChartColors';
import { shortDate } from '@/shared/lib/admin/dateRange';
import { chartInk, chartTooltipStyle } from '@/shared/lib/chartStyles';

import type { SearchDailyPoint } from '../lib/searchConsole';

type SearchTrendChartProps = {
  all: SearchDailyPoint[];
  blog: SearchDailyPoint[];
  lastDate: string | null;
};

const sum = (ps: SearchDailyPoint[], k: 'clicks' | 'impressions') =>
  ps.reduce((a, p) => a + p[k], 0);

/**
 * 구글 검색 일별 추이 — 노출(왼쪽 축)과 클릭(오른쪽 축).
 * 노출은 수십~수백, 클릭은 0~몇이라 한 축에 두면 클릭이 바닥에 붙는다 → 축을 둘로 나눈다.
 * 사이트 전체와 블로그를 같은 모양 두 칸으로 나란히 — "블로그가 검색을 끌어오나"를 바로 견준다.
 */
const Panel = ({
  title,
  points,
}: {
  title: string;
  points: SearchDailyPoint[];
}) => {
  const clicks = sum(points, 'clicks');
  const impressions = sum(points, 'impressions');
  return (
    <div className='rounded-lg border border-line p-4'>
      <div className='flex flex-wrap items-baseline justify-between gap-2'>
        <div className='text-sm font-medium'>{title}</div>
        <span className='text-xs tabular-nums text-text-subtle'>
          노출 {impressions.toLocaleString('ko-KR')} · 클릭{' '}
          {clicks.toLocaleString('ko-KR')}
          {impressions > 0 &&
            ` · 클릭률 ${((clicks / impressions) * 100).toFixed(1)}%`}
        </span>
      </div>
      <ResponsiveContainer width='100%' height={140}>
        <LineChart
          data={points}
          margin={{ top: 12, right: 0, left: 0, bottom: 0 }}
        >
          <CartesianGrid vertical={false} stroke={chartInk.grid} />
          <XAxis
            dataKey='label'
            tick={{ fill: chartInk.axis, fontSize: 10 }}
            tickLine={false}
            axisLine={false}
            interval='preserveStartEnd'
            minTickGap={32}
          />
          <YAxis
            yAxisId='imp'
            allowDecimals={false}
            tick={{ fill: chartInk.axis, fontSize: 10 }}
            tickLine={false}
            axisLine={false}
            width={32}
          />
          <YAxis
            yAxisId='clk'
            orientation='right'
            allowDecimals={false}
            tick={{ fill: chartInk.axis, fontSize: 10 }}
            tickLine={false}
            axisLine={false}
            width={24}
          />
          <Tooltip
            contentStyle={chartTooltipStyle}
            formatter={(value, name) => [
              Number(value).toLocaleString('ko-KR'),
              name === 'impressions' ? '노출' : '클릭',
            ]}
          />
          <Line
            yAxisId='imp'
            dataKey='impressions'
            stroke={adminInk.sky}
            strokeWidth={1.5}
            dot={false}
          />
          <Line
            yAxisId='clk'
            dataKey='clicks'
            stroke={adminInk.primary}
            strokeWidth={2}
            dot={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
};

export const SearchTrendChart = ({
  all,
  blog,
  lastDate,
}: SearchTrendChartProps) => (
  <div className='space-y-2'>
    <p className='text-xs text-text-subtle'>
      하늘색 = 노출(검색 결과에 뜬 횟수, 왼쪽 축) · 파랑 = 클릭(오른쪽 축).{' '}
      {lastDate
        ? `${shortDate(lastDate)}까지 집계`
        : '이 기간엔 아직 검색 데이터가 없어요.'}
    </p>
    {lastDate && (
      <div className='grid grid-cols-1 gap-3 lg:grid-cols-2'>
        <Panel
          title='사이트 전체'
          points={all.filter((point) => point.date <= lastDate)}
        />
        <Panel
          title='블로그'
          points={blog.filter((point) => point.date <= lastDate)}
        />
      </div>
    )}
  </div>
);

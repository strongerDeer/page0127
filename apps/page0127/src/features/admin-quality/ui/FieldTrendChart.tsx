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
import { chartInk } from '@/shared/lib/chartStyles';

import type { FieldHistoryRow } from '../api/getQualityDashboard';

const percent = (value: number) => Math.round(value * 100) + '%';

// metric='lcp'의 good 비율(0~1)을 주 단위로. 값 없는 주는 점만(선 안 이음).
export const FieldTrendChart = ({ rows }: { rows: FieldHistoryRow[] }) => {
  const data = rows
    .filter((r) => r.metric === 'lcp')
    .map((r) => ({ week: r.period_end.slice(5), good: r.good }));

  if (data.length === 0) {
    return (
      <p className='text-xs text-text-subtle'>
        Chrome 사용자 통계(CrUX)는 아직 주간 데이터가 없습니다.
      </p>
    );
  }

  return (
    <section className='pt-2'>
      <h3 className='mb-3 text-base font-bold'>주간 LCP 양호 비율 · CrUX</h3>
      <ResponsiveContainer width='100%' height={220}>
        <LineChart data={data}>
          <CartesianGrid stroke={chartInk.grid} strokeDasharray='3 3' />
          <XAxis dataKey='week' tick={{ fill: chartInk.axis, fontSize: 11 }} />
          <YAxis
            domain={[0, 1]}
            tickFormatter={percent}
            tick={{ fill: chartInk.axis, fontSize: 11 }}
          />
          <Tooltip
            formatter={(value) => [percent(Number(value)), '양호 비율']}
          />
          <Line
            type='monotone'
            dataKey='good'
            stroke={adminInk.primary}
            connectNulls={false}
            dot
          />
        </LineChart>
      </ResponsiveContainer>
    </section>
  );
};

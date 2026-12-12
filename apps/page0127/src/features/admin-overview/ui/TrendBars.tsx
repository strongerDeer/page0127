'use client';

import { Activity, BookPlus, Clock3, UserRoundPlus } from 'lucide-react';
import {
  Bar,
  BarChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

import { chartTooltipStyle } from '@/shared/lib/chartStyles';

import type { TrendPoint } from '../lib/trend';

const ICONS = {
  visits: Activity,
  signups: UserRoundPlus,
  books: BookPlus,
  hours: Clock3,
};

type TrendBarsProps = {
  title: string;
  icon: keyof typeof ICONS;
  /** 툴팁 단위 ('명', '권') */
  unit: string;
  points: TrendPoint[];
  summary: string;
  /** 같은 일수의 앞 기간 대비 변화율(%) */
  change?: number | null;
  /** 운영 기록(인스타 공유·기능 출시) 세로선 — label 은 축 표기 'MM/DD' 와 같아야 한다 */
  markers?: { label: string; title: string }[];
};

/**
 * 날짜별 개수 막대. 하루 단위로 끊기는 셈(가입 0·1·3건)이라 선보다 막대가 정직하다 —
 * 선은 "0과 3 사이에 1.5인 순간"이 있는 것처럼 보인다.
 * 세 지표를 한 차트에 겹치지 않고 따로 그린다: 방문자(수십)와 가입(0~2)은 크기가 달라
 * 한 축에 두면 작은 쪽이 바닥에 붙는다.
 */
export const TrendBars = ({
  title,
  icon,
  unit,
  points,
  summary,
  change = null,
  markers = [],
}: TrendBarsProps) => {
  const Icon = ICONS[icon];
  const changeTone =
    change === null || change === 0
      ? 'text-text-subtle'
      : change > 0
        ? 'text-emerald-700 dark:text-emerald-300'
        : 'text-rose-700 dark:text-rose-300';
  return (
    <div className='min-w-0 rounded-lg border border-line p-4'>
      <h3 className='flex items-center gap-2 text-sm font-semibold'>
        <Icon
          aria-hidden
          className='size-4 shrink-0 text-neutral-500 dark:text-neutral-400'
        />
        {title}
      </h3>
      <div className='mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-1 text-xs tabular-nums'>
        <span className='font-medium text-text-body'>{summary}</span>
        {change !== null && (
          <span className={`font-semibold ${changeTone}`} title='앞 기간 대비'>
            <span className='sr-only'>앞 기간 대비 </span>
            {change > 0 ? '+' : change < 0 ? '−' : ''}
            {Math.abs(change)}%
          </span>
        )}
      </div>
      <ResponsiveContainer width='100%' height={120}>
        <BarChart
          data={points}
          margin={{ top: 12, right: 4, left: 0, bottom: 0 }}
        >
          <XAxis
            dataKey='label'
            tick={{ fill: 'var(--text-subtle)', fontSize: 10 }}
            tickLine={false}
            axisLine={false}
            interval='preserveStartEnd'
            minTickGap={32}
          />
          <YAxis
            allowDecimals={false}
            tick={{ fill: 'var(--text-subtle)', fontSize: 10 }}
            tickLine={false}
            axisLine={false}
            // 세 자리(책 100권+)까지 잘리지 않는 폭. 음수 여백으로 줄이면 두 자리부터 잘린다
            width={28}
          />
          <Tooltip
            cursor={{ fill: 'var(--sunken)' }}
            contentStyle={chartTooltipStyle}
            labelFormatter={(label) =>
              [
                label,
                ...markers
                  .filter((marker) => marker.label === label)
                  .map(({ title }) => title),
              ].join(' · ')
            }
            formatter={(value) => [`${Number(value)}${unit}`, title]}
          />
          <Bar
            dataKey='count'
            fill='var(--chart-1)'
            fillOpacity={0.85}
            radius={[3, 3, 0, 0]}
          />
          {/* 입력은 유입분석에서만 — 대시보드는 "그날 뭐가 있었나" 선만 본다 */}
          {markers.map((m) => (
            <ReferenceLine
              key={`${m.label}-${m.title}`}
              x={m.label}
              className='text-neutral-500 dark:text-neutral-400'
              stroke='currentColor'
              strokeDasharray='2 2'
            />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};

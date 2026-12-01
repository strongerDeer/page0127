'use client';

import {
  Bar,
  BarChart,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

import { adminInk } from '@/shared/lib/admin/adminChartColors';
import { chartInk, chartTooltipStyle } from '@/shared/lib/chartStyles';

import type { TrendPoint } from '../lib/trend';

type TrendBarsProps = {
  title: string;
  /** 툴팁 단위 ('명', '권') */
  unit: string;
  points: TrendPoint[];
  /** 제목 옆 요약 (예: '30일 합계 12명') */
  summary: string;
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
  unit,
  points,
  summary,
  markers = [],
}: TrendBarsProps) => {
  const max = Math.max(0, ...points.map((p) => p.count));
  return (
    <div className='rounded-lg border border-line p-4'>
      <div className='flex items-baseline justify-between gap-2'>
        <div className='text-sm font-medium'>{title}</div>
        <span className='text-xs text-text-subtle'>{summary}</span>
      </div>
      <ResponsiveContainer width='100%' height={120}>
        <BarChart
          data={points}
          margin={{ top: 12, right: 4, left: 0, bottom: 0 }}
        >
          <XAxis
            dataKey='label'
            tick={{ fill: chartInk.axis, fontSize: 10 }}
            tickLine={false}
            axisLine={false}
            interval='preserveStartEnd'
            minTickGap={32}
          />
          <YAxis
            allowDecimals={false}
            tick={{ fill: chartInk.axis, fontSize: 10 }}
            tickLine={false}
            axisLine={false}
            // 세 자리(책 100권+)까지 잘리지 않는 폭. 음수 여백으로 줄이면 두 자리부터 잘린다
            width={28}
          />
          <Tooltip
            cursor={{ fill: chartInk.cursor }}
            contentStyle={chartTooltipStyle}
            formatter={(value) => [`${Number(value)}${unit}`, title]}
          />
          <Bar dataKey='count' fill={adminInk.primary} radius={[3, 3, 0, 0]}>
            {/* 가장 큰 칸만 민트로 — "언제가 제일 많았나"가 바로 보이게 (0 뿐이면 강조 없음) */}
            {points.map((p) => (
              <Cell
                key={p.label}
                fill={
                  max > 0 && p.count === max ? adminInk.mint : adminInk.primary
                }
              />
            ))}
          </Bar>
          {/* 입력은 유입분석에서만 — 대시보드는 "그날 뭐가 있었나" 선만 본다 */}
          {markers.map((m) => (
            <ReferenceLine
              key={`${m.label}-${m.title}`}
              x={m.label}
              stroke={chartInk.axis}
              strokeDasharray='2 2'
              label={{
                value: m.title.length > 8 ? `${m.title.slice(0, 8)}…` : m.title,
                position: 'insideTopLeft',
                fill: chartInk.axis,
                fontSize: 9,
              }}
            />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
};

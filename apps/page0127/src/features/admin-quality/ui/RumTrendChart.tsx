'use client';

import { rateRumValue, RUM_THRESHOLDS, rumConfidence } from '@repo/quality/rum';
import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

import { adminInk } from '@/shared/lib/admin/adminChartColors';
import { chartInk } from '@/shared/lib/chartStyles';

import { QualityHelp } from './QualityHelp';
import { RumPeriod } from './RumPeriod';

import type { RumWindow } from '../api/getQualityDashboard';

/**
 * 자체 RUM의 일별 p75 추세.
 *
 * CrUX 추세(FieldTrendChart)와 **다른 차트로 둔다.** CrUX는 28일 이동창 값이라 하루치
 * 변화가 1/28로 희석돼 나타나고, 여기는 그날 방문만으로 계산한 값이라 훨씬 민감하다.
 * 한 차트에 겹쳐 그리면 같은 이름의 서로 다른 숫자를 비교하게 된다.
 */

const formatMs = (value: number) =>
  value >= 1000
    ? Number((value / 1000).toFixed(2)) + '초'
    : Math.round(value) + 'ms';

const labels = { good: '양호', 'needs-improvement': '개선 필요', poor: '느림' };

export const RumTrendChart = ({ rum }: { rum: RumWindow | null }) => {
  const latest = rum?.trend.at(-1);
  if (!rum || !latest) {
    return (
      <p className='text-sm text-text-subtle'>
        {rum ? (
          <>
            일별 추세를 표시할 실사용 표본이 아직 없습니다.{' '}
            {rum.truncated && <RumPeriod rum={rum} />}
          </>
        ) : (
          <strong className='text-red-700'>
            실사용 추세를 불러오지 못했습니다.
          </strong>
        )}
      </p>
    );
  }

  const metric = rum.trendMetric;
  const label = metric.toUpperCase();
  const format =
    metric === 'cls' ? (v: number) => String(Number(v.toFixed(3))) : formatMs;
  const [goodThreshold] = RUM_THRESHOLDS[metric];
  const confidence = rumConfidence(latest.count);
  // 표본이 없는 날짜에 선이 이어지지 않도록 빈 지점을 추가한다.
  const points = new Map(rum.trend.map((p) => [p.day, p]));
  const data = [];
  for (
    let time = Date.parse(rum.trend[0].day);
    time <= Date.parse(latest.day);
    time += 86400000
  ) {
    const day = new Date(time).toISOString().slice(0, 10);
    const point = points.get(day);
    data.push({
      day: day.slice(5),
      p75: point?.p75 ?? null,
      count: point?.count,
    });
  }

  return (
    <section className='space-y-2 pt-2'>
      <div className='flex flex-wrap items-baseline justify-between gap-2'>
        <div className='flex items-center gap-1'>
          <h3 className='text-base font-bold'>일별 {label} 추세</h3>
          <QualityHelp label={'일별 ' + label + ' 추세'}>
            {metric === 'lcp' &&
              '방문 4건 중 3건에서 주요 콘텐츠가 보이기까지 걸린 시간(p75)입니다. '}
            점선은 양호 기준({format(goodThreshold)} 이하)입니다. 표본이 없는
            날은 선이 끊깁니다.
          </QualityHelp>
        </div>
        <RumPeriod rum={rum} daily />
      </div>
      <p className='text-sm'>
        {latest.day.slice(5)}{' '}
        <strong>
          {confidence === 'ok'
            ? format(latest.p75) +
              ' · ' +
              labels[rateRumValue(metric, latest.p75)]
            : confidence === 'low'
              ? format(latest.p75) + ' · 참고용'
              : '표본 부족'}
        </strong>
        <span className='text-text-subtle'> · 표본 {latest.count}건</span>
      </p>
      <ResponsiveContainer width='100%' height={220}>
        <LineChart data={data}>
          <CartesianGrid stroke={chartInk.grid} strokeDasharray='3 3' />
          <XAxis dataKey='day' tick={{ fill: chartInk.axis, fontSize: 11 }} />
          <YAxis
            tick={{ fill: chartInk.axis, fontSize: 11 }}
            tickFormatter={format}
          />
          <Tooltip
            // recharts 3의 formatter는 value를 넓은 유니온으로 준다 — 여기서 좁힌다.
            // 표본 수를 함께 띄우는 게 핵심이다: p75만 보면 n=2인 날의 튐을
            // 실제 악화로 오해한다.
            formatter={(value, _name, item) => {
              const ms = typeof value === 'number' ? value : Number(value);
              const count = (item?.payload as { count?: number } | undefined)
                ?.count;
              return [
                count ? `${format(ms)} (n=${count})` : format(ms),
                `${label} p75`,
              ];
            }}
          />
          <ReferenceLine
            ifOverflow='extendDomain'
            y={goodThreshold}
            stroke='#047857'
            strokeDasharray='4 4'
          />
          <Line
            type='monotone'
            dataKey='p75'
            stroke={adminInk.primary}
            connectNulls={false}
            dot
          />
        </LineChart>
      </ResponsiveContainer>
    </section>
  );
};

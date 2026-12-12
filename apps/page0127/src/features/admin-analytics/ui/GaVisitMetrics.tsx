import { changeRate } from '@/shared/lib/admin/dateRange';

import {
  formatMetric,
  type VisitMetricComparison,
  type VisitMetricReports,
} from '../lib/ga4Reports';
import { visitShares } from '../lib/insights';

type ChangeKind = 'ratio' | '명' | '회';

/** 비율 지표는 %p, 인원과 횟수는 증감률과 실제 증감 수를 함께 표시 */
const changeValue = (
  cur: number | undefined,
  prev: number | undefined,
  kind: ChangeKind
) => {
  if (cur === undefined || prev === undefined) return undefined;
  const difference = cur - prev;
  if (kind === 'ratio') {
    return { amount: Math.round(difference * 1000) / 10, unit: '%p' };
  }
  const rate = changeRate(cur, prev);
  return {
    amount: difference,
    unit: kind,
    percent: rate === null ? undefined : Math.round(rate * 100),
  };
};

const signedChange = (value: number, unit: string) => {
  const sign = value > 0 ? '+' : value < 0 ? '−' : '';
  return `${sign}${Math.abs(value).toLocaleString('ko-KR', { maximumFractionDigits: 1 })}${unit}`;
};

const VisitChange = ({
  amount,
  unit,
  percent,
}: NonNullable<ReturnType<typeof changeValue>>) => {
  const tone =
    amount > 0
      ? 'text-emerald-700 dark:text-emerald-300'
      : amount < 0
        ? 'text-rose-700 dark:text-rose-300'
        : 'text-text-body';

  return (
    <dd className='mt-1 text-xs font-medium text-text-body'>
      앞 기간 대비{' '}
      <span className={`tabular-nums ${tone}`}>
        {percent === undefined ? (
          <span className='whitespace-nowrap'>
            {signedChange(amount, unit)}
          </span>
        ) : (
          <>
            <span className='whitespace-nowrap'>
              {signedChange(percent, '%')}
            </span>{' '}
            <span className='whitespace-nowrap'>
              ({signedChange(amount, unit)})
            </span>
          </>
        )}
      </span>
    </dd>
  );
};

const readMetrics = (reports: VisitMetricReports) => {
  const summary = reports.summary.rows[0]?.values ?? [];
  const human = reports.humanSummary.rows[0]?.values ?? [];
  return {
    domesticUsers: human[0] ?? 0,
    domesticViews: human[2] ?? 0,
    ...visitShares(reports),
    engagementRate: summary[1] > 0 ? summary[3] : undefined,
    totalUsers: summary[0] ?? 0,
  };
};

export const GaVisitMetrics = ({
  reports,
  comparison,
}: {
  reports: VisitMetricReports;
  comparison: VisitMetricComparison | null;
}) => {
  const selected = readMetrics(reports);
  const current = comparison ? readMetrics(comparison.current) : null;
  const previous = comparison ? readMetrics(comparison.previous) : null;
  const change = (key: keyof typeof selected, kind: ChangeKind) =>
    changeValue(current?.[key], previous?.[key], kind);

  const metrics = [
    {
      label: '국내 방문자',
      value: `${formatMetric(selected.domesticUsers, 'int')}명`,
      hint: '국내 접속 기준',
      change: change('domesticUsers', '명'),
    },
    {
      label: '페이지뷰',
      value: `${formatMetric(selected.domesticViews, 'int')}회`,
      hint: '국내 접속 기준',
      change: change('domesticViews', '회'),
    },
    {
      label: '검색 유입',
      value: formatMetric(selected.searchShare ?? 0, 'percent'),
      hint: '자연·유료 검색 세션 비율',
      change: change('searchShare', 'ratio'),
    },
    {
      label: '모바일 비중',
      value: formatMetric(selected.mobileShare ?? 0, 'percent'),
      hint: '휴대폰·태블릿 포함',
      change: change('mobileShare', 'ratio'),
    },
    {
      label: '참여율',
      value: formatMetric(selected.engagementRate ?? 0, 'percent'),
      hint: 'GA 참여 세션 비율',
      change: change('engagementRate', 'ratio'),
    },
    {
      label: 'GA 전체 사용자',
      value: `${formatMetric(selected.totalUsers, 'int')}명`,
      hint: '해외 접속·봇 포함',
      change: change('totalUsers', '명'),
    },
  ];

  return (
    <dl
      aria-label='선택 기간 방문 지표'
      className='grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-6'
    >
      {metrics.map((metric, index) => (
        <div
          key={metric.label}
          className={`min-w-0 rounded-lg border p-3 ${index === 0 ? 'border-primary/25 bg-primary/5' : 'border-line'}`}
        >
          <dt className='text-xs font-medium text-text-body'>{metric.label}</dt>
          <dd className='mt-0.5 text-xl font-semibold tracking-tight text-text-strong tabular-nums'>
            {metric.value}
          </dd>
          <dd className='text-xs leading-snug text-text-subtle'>
            {metric.hint}
          </dd>
          {metric.change && <VisitChange {...metric.change} />}
        </div>
      ))}
    </dl>
  );
};

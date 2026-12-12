'use client';

import { useId, useState } from 'react';

import { ChevronDown } from 'lucide-react';

import { addDays, shortDate } from '@/shared/lib/admin/dateRange';

import type { GaEventTimelineResult } from '../api/getGaEventTimeline';
import type { TimelineRow } from '../lib/eventTimeline';

const views = [
  ['daily', '선택 기간'],
  ['hourly', '어제·오늘 시간별'],
] as const;

type View = (typeof views)[number][0];

const formatCount = (count: number) => count.toLocaleString('ko-KR');
const sum = (counts: number[]) =>
  counts.reduce((total, count) => total + count, 0);

const Count = ({ count }: { count: number }) => (
  <>
    {formatCount(count)}
    <span className='ml-0.5 text-xs font-normal'>회</span>
  </>
);

const Breakdown = ({
  label,
  counts,
  formatBucket,
}: {
  label: string;
  counts: number[];
  formatBucket: (index: number) => string;
}) => {
  const entries = counts
    .map((count, index) => ({ count, index }))
    .filter(({ count }) => count > 0)
    .reverse();

  return (
    <div className='rounded-md border border-line bg-background px-3 py-2'>
      <p className='mb-1.5 text-xs font-semibold text-text-body'>{label}</p>
      {entries.length > 0 ? (
        <dl className='grid gap-x-6 gap-y-1.5 text-sm min-[380px]:grid-cols-2'>
          {entries.map(({ index, count }) => (
            <div
              key={index}
              className='flex justify-between gap-2 tabular-nums'
            >
              <dt className='text-text-subtle'>{formatBucket(index)}</dt>
              <dd className='font-medium text-text-strong'>
                <Count count={count} />
              </dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className='text-xs text-text-subtle'>발생 기록 없음</p>
      )}
    </div>
  );
};

const formatHour = (hour: number) => `${String(hour).padStart(2, '0')}:00`;

const EventRow = ({
  row,
  view,
  todayCount,
  days,
}: {
  row: TimelineRow;
  view: View;
  todayCount: number;
  days: string[];
}) => {
  const [expanded, setExpanded] = useState(false);
  const detailsId = useId();
  const hourly = view === 'hourly';
  const countCell = 'px-1.5 py-2.5 text-right tabular-nums sm:px-3';
  const spansYears = days[0].slice(0, 4) !== days.at(-1)?.slice(0, 4);

  return (
    <>
      <tr className='border-b border-line/70'>
        <th scope='row' className='p-0 text-left font-medium'>
          <button
            type='button'
            aria-expanded={expanded}
            aria-controls={detailsId}
            onClick={() => setExpanded((open) => !open)}
            className='group flex min-h-11 w-full items-center gap-1 rounded-sm px-1.5 py-2.5 text-left text-sm leading-snug text-text-strong hover:bg-primary/5 focus-visible:outline-2 focus-visible:outline-primary sm:gap-2 sm:px-3'
          >
            <ChevronDown
              aria-hidden='true'
              className='size-3.5 shrink-0 -rotate-90 text-text-subtle group-aria-expanded:rotate-0'
            />
            {row.label}
          </button>
        </th>
        {hourly && (
          <>
            <td className={`${countCell} font-semibold text-text-strong`}>
              {formatCount(todayCount)}
            </td>
            <td className={`${countCell} text-text-subtle`}>
              {formatCount(row.total - todayCount)}
            </td>
          </>
        )}
        <td className={`${countCell} font-semibold text-text-strong`}>
          {formatCount(row.total)}
        </td>
      </tr>
      <tr id={detailsId} hidden={!expanded} className='border-b border-line/70'>
        <td colSpan={hourly ? 4 : 2} className='bg-primary/5 px-2 py-3 sm:px-3'>
          {expanded && (
            <>
              {hourly ? (
                <div className='grid gap-2.5 md:grid-cols-2'>
                  <Breakdown
                    label='오늘 시간대별'
                    counts={row.counts.slice(24)}
                    formatBucket={formatHour}
                  />
                  <Breakdown
                    label='어제 시간대별'
                    counts={row.counts.slice(0, 24)}
                    formatBucket={formatHour}
                  />
                </div>
              ) : (
                <Breakdown
                  label='날짜별 발생 횟수'
                  counts={row.counts}
                  formatBucket={(index) =>
                    spansYears ? days[index] : shortDate(days[index])
                  }
                />
              )}
              <p className='mt-2 text-xs wrap-anywhere text-text-subtle'>
                GA4 <code>{row.caption}</code>
              </p>
            </>
          )}
        </td>
      </tr>
    </>
  );
};

export const EventTimelinePanel = ({
  result,
}: {
  result: GaEventTimelineResult;
}) => {
  const [view, setView] = useState<View>('daily');
  const [showZero, setShowZero] = useState(false);

  if (result.status !== 'ok') return null;

  const hourly = view === 'hourly';
  const groups = (hourly ? result.hourly : result.daily).map((group) => ({
    ...group,
    rows: group.rows.map((row) => ({
      row,
      todayCount: hourly ? sum(row.counts.slice(24)) : 0,
    })),
  }));
  const events = groups.flatMap((group) =>
    group.rows.map((event) => ({ ...event, groupLabel: group.label }))
  );
  const total = sum(events.map(({ row }) => row.total));
  const todayTotal = sum(events.map(({ todayCount }) => todayCount));
  const top = events.reduce<(typeof events)[number] | undefined>(
    (most, event) => (event.row.total > (most?.row.total ?? 0) ? event : most),
    undefined
  );
  const firstDay = result.days[0];
  const lastDay = result.days.at(-1) ?? firstDay;
  const selectedPeriod =
    firstDay === lastDay ? firstDay : `${firstDay} ~ ${lastDay}`;
  const period = hourly
    ? `${shortDate(addDays(result.today, -1))}–${shortDate(result.today)} · 한국 시간`
    : selectedPeriod;

  return (
    <div className='min-w-0 rounded-lg border border-line p-3 sm:p-4'>
      <div className='mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-2'>
        <div
          role='group'
          aria-label='이벤트 보기'
          className='inline-flex gap-0.5 rounded-lg border border-line p-0.5 text-sm'
        >
          {views.map(([key, label]) => (
            <button
              key={key}
              type='button'
              aria-pressed={view === key}
              onClick={() => setView(key)}
              className='min-h-9 rounded-md px-3 text-text-body hover:bg-primary/5 focus-visible:outline-2 focus-visible:outline-primary aria-pressed:bg-primary/10 aria-pressed:font-semibold aria-pressed:text-text-strong'
            >
              {label}
            </button>
          ))}
        </div>
        <p className='text-xs tabular-nums text-text-subtle'>{period}</p>
      </div>

      <dl
        className={`mb-4 grid grid-cols-2 gap-2.5 ${hourly && top ? 'sm:grid-cols-3' : ''}`}
      >
        <div className='min-w-0 rounded-lg border border-primary/20 bg-primary/5 p-3 sm:px-4'>
          <dt className='text-xs font-medium text-text-body'>
            {hourly ? '오늘 발생' : '기간 내 발생'}
          </dt>
          <dd className='mt-1 text-2xl font-semibold tabular-nums text-text-strong'>
            <Count count={hourly ? todayTotal : total} />
          </dd>
        </div>
        {hourly && (
          <div className='min-w-0 rounded-lg border border-line p-3 sm:px-4'>
            <dt className='text-xs font-medium text-text-body'>어제 발생</dt>
            <dd className='mt-1 text-2xl font-semibold tabular-nums text-text-strong'>
              <Count count={total - todayTotal} />
            </dd>
          </div>
        )}
        {top && (
          <div
            className={`min-w-0 rounded-lg border border-line p-3 sm:px-4 ${hourly ? 'col-span-2 sm:col-span-1' : ''}`}
          >
            <dt className='text-xs font-medium text-text-body'>
              {hourly ? '어제·오늘 최다' : '기간 내 최다'}
            </dt>
            <dd className='mt-1.5 flex flex-wrap items-baseline gap-x-2 gap-y-0.5'>
              <span className='text-sm font-semibold text-text-strong'>
                {top.groupLabel} · {top.row.label}
              </span>
              <span className='text-base font-semibold tabular-nums text-text-strong'>
                <Count count={top.row.total} />
              </span>
            </dd>
          </div>
        )}
      </dl>

      <div className='mb-2 flex flex-wrap items-center justify-between gap-x-4'>
        <p className='text-xs text-text-subtle'>
          GA4 집계는 몇 시간 늦을 수 있어요.
        </p>
        <label className='inline-flex min-h-9 cursor-pointer items-center gap-2 text-xs font-medium text-text-body'>
          <input
            type='checkbox'
            checked={showZero}
            onChange={(event) => setShowZero(event.target.checked)}
            className='size-4 accent-primary'
          />
          0회 이벤트도 보기
        </label>
      </div>

      {total === 0 && !showZero ? (
        <p className='rounded-lg border border-dashed border-line px-3 py-6 text-center text-sm text-text-subtle'>
          이 기간에 기록된 이벤트가 없어요.
        </p>
      ) : (
        <div className='overflow-hidden rounded-lg border border-line'>
          <table key={view} className='w-full table-fixed text-sm'>
            <caption className='sr-only'>
              이벤트별 발생 횟수. 이벤트명을 누르면 발생 내역을 볼 수 있어요.
            </caption>
            <thead className='border-b border-line bg-primary/5 text-xs text-text-body'>
              <tr>
                <th
                  scope='col'
                  className='px-2 py-2.5 text-left font-medium sm:px-3'
                >
                  이벤트
                </th>
                {hourly && (
                  <>
                    <th
                      scope='col'
                      className='w-11 px-1.5 py-2.5 text-right font-semibold text-text-strong sm:w-24 sm:px-3'
                    >
                      오늘
                    </th>
                    <th
                      scope='col'
                      className='w-11 px-1.5 py-2.5 text-right font-medium sm:w-24 sm:px-3'
                    >
                      어제
                    </th>
                  </>
                )}
                <th
                  scope='col'
                  className='w-11 px-1.5 py-2.5 text-right font-medium sm:w-24 sm:px-3'
                >
                  합계
                </th>
              </tr>
            </thead>
            {groups.map((group) => {
              const rows = group.rows.filter(
                ({ row }) => showZero || row.total > 0
              );
              if (rows.length === 0) return null;

              return (
                <tbody
                  key={group.key}
                  className='border-b border-line last:border-b-0'
                >
                  <tr className='border-b border-line/70 bg-primary/5'>
                    <th
                      scope='rowgroup'
                      colSpan={hourly ? 4 : 2}
                      className='px-2 py-1.5 text-left text-xs font-semibold text-text-body sm:px-3'
                    >
                      {group.label}
                    </th>
                  </tr>
                  {rows.map(({ row, todayCount }) => (
                    <EventRow
                      key={row.id}
                      row={row}
                      view={view}
                      todayCount={todayCount}
                      days={result.days}
                    />
                  ))}
                </tbody>
              );
            })}
          </table>
        </div>
      )}
    </div>
  );
};

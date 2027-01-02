'use client';

import { useId, useState } from 'react';

import {
  Activity,
  Bell,
  BookMarked,
  BookOpen,
  CalendarDays,
  ChevronDown,
  Gift,
  Keyboard,
  Library,
  ListChecks,
  type LucideIcon,
  MousePointer2,
  Quote,
  Share2,
  Trophy,
  UserPlus,
  Users,
} from 'lucide-react';

import { addDays, shortDate } from '@/shared/lib/admin/dateRange';

import type { GaEventTimelineResult } from '../api/getGaEventTimeline';
import type { TimelineRow } from '../lib/eventTimeline';

const GROUP_ICONS: Partial<Record<string, LucideIcon>> = {
  sentence: Quote,
  typing: Keyboard,
  'book-calendar': CalendarDays,
  'official-library': Library,
  'taste-test': ListChecks,
  'year-cheer': Gift,
  home: BookOpen,
  signup: UserPlus,
  cta: MousePointer2,
  books: BookMarked,
  social: Users,
  return: Bell,
  spread: Share2,
};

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

const formatPeriod = (from: string, to: string) =>
  from === to ? from : `${from} ~ ${to}`;

const BarBreakdown = ({
  label,
  period,
  counts,
  maxCount,
  formatBucket,
  describeBucket = formatBucket,
}: {
  label: string;
  period: string;
  counts: number[];
  maxCount: number;
  formatBucket: (index: number) => string;
  describeBucket?: (index: number) => string;
}) => (
  <figure className='min-w-0 rounded-md border border-line bg-background px-3 py-2'>
    <figcaption className='flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-xs'>
      <span className='font-semibold text-text-body'>{label}</span>
      <span className='text-text-subtle tabular-nums'>{period}</span>
    </figcaption>
    <ol
      aria-label={label}
      tabIndex={0}
      className='relative mt-1 flex items-end gap-1 overflow-x-auto overscroll-x-contain rounded-sm pb-1 focus-visible:outline-2 focus-visible:outline-primary'
    >
      {counts.map((count, index) => (
        <li
          key={index}
          className='min-w-6 flex-1 text-center text-[10px] tabular-nums sm:min-w-8 sm:text-xs'
          title={`${describeBucket(index)} · ${formatCount(count)}회`}
        >
          <span className='flex h-24 items-end justify-center border-b border-line'>
            <span className='flex w-full flex-col items-center gap-0.5'>
              {count > 0 && (
                <span
                  aria-hidden
                  className='block w-full truncate text-text-body'
                >
                  {formatCount(count)}
                </span>
              )}
              <span
                aria-hidden
                className={`w-3/5 max-w-10 rounded-t ${count > 0 ? 'bg-primary' : 'bg-line'}`}
                style={{
                  height: `${count > 0 ? Math.max(2, (68 * count) / maxCount) : 1}px`,
                }}
              />
            </span>
          </span>
          <span className='mt-1 block text-text-subtle'>
            {formatBucket(index)}
          </span>
          <span className='sr-only'> {formatCount(count)}회</span>
        </li>
      ))}
    </ol>
  </figure>
);

const formatHour = (hour: number) => `${String(hour).padStart(2, '0')}:00`;

const EventRow = ({
  row,
  view,
  todayCount,
  today,
  days,
}: {
  row: TimelineRow;
  view: View;
  todayCount: number;
  today: string;
  days: string[];
}) => {
  const [expanded, setExpanded] = useState(false);
  const detailsId = useId();
  const hourly = view === 'hourly';
  const countCell = 'px-1.5 py-2.5 text-right tabular-nums sm:px-3';
  const maxCount = Math.max(1, ...row.counts);

  return (
    <>
      <tr
        className={`border-b border-line/70 hover:bg-primary/5 focus-within:bg-primary/5 ${expanded ? 'bg-primary/5' : ''}`}
      >
        <th scope='row' className='p-0 text-left font-medium'>
          <button
            type='button'
            aria-expanded={expanded}
            aria-controls={detailsId}
            title={row.caption}
            onClick={() => setExpanded((open) => !open)}
            className='group flex min-h-11 w-full items-center gap-1 rounded-sm px-1.5 py-2.5 text-left text-sm leading-snug text-text-strong focus-visible:outline-2 focus-visible:outline-primary sm:gap-2 sm:px-3'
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
          {expanded &&
            (hourly ? (
              <div className='grid min-w-0 grid-cols-1 gap-2'>
                <BarBreakdown
                  label='어제 시간대별'
                  period={addDays(today, -1)}
                  counts={row.counts.slice(0, 24)}
                  maxCount={maxCount}
                  formatBucket={formatHour}
                />
                <BarBreakdown
                  label='오늘 시간대별'
                  period={today}
                  counts={row.counts.slice(24)}
                  maxCount={maxCount}
                  formatBucket={formatHour}
                />
              </div>
            ) : (
              <BarBreakdown
                label='날짜별 발생 횟수'
                period={formatPeriod(days[0], days.at(-1) ?? days[0])}
                counts={row.counts}
                maxCount={maxCount}
                formatBucket={(index) => shortDate(days[index])}
                describeBucket={(index) => days[index]}
              />
            ))}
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
  const period = hourly
    ? `${shortDate(addDays(result.today, -1))}–${shortDate(result.today)} · 한국 시간`
    : formatPeriod(firstDay, lastDay);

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
          <dt className='flex items-center gap-1.5 text-xs font-medium text-text-body'>
            <Activity aria-hidden className='size-3.5 text-primary' />
            {hourly ? '오늘 발생' : '기간 내 발생'}
          </dt>
          <dd className='mt-1 text-2xl font-semibold tabular-nums text-text-strong'>
            <Count count={hourly ? todayTotal : total} />
          </dd>
        </div>
        {hourly && (
          <div className='min-w-0 rounded-lg border border-line p-3 sm:px-4'>
            <dt className='flex items-center gap-1.5 text-xs font-medium text-text-body'>
              <CalendarDays aria-hidden className='size-3.5 text-text-subtle' />
              어제 발생
            </dt>
            <dd className='mt-1 text-2xl font-semibold tabular-nums text-text-strong'>
              <Count count={total - todayTotal} />
            </dd>
          </div>
        )}
        {top && (
          <div
            className={`min-w-0 rounded-lg border border-line p-3 sm:px-4 ${hourly ? 'col-span-2 sm:col-span-1' : ''}`}
          >
            <dt className='flex items-center gap-1.5 text-xs font-medium text-text-body'>
              <Trophy aria-hidden className='size-3.5 text-text-subtle' />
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
              const Icon = GROUP_ICONS[group.key] ?? Activity;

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
                      <span className='flex items-center gap-2'>
                        <Icon
                          aria-hidden
                          className='size-3.5 shrink-0 text-primary'
                        />
                        {group.label}
                      </span>
                    </th>
                  </tr>
                  {group.key === 'signup' && (
                    <tr className='border-b border-line/70'>
                      <td
                        colSpan={hourly ? 4 : 2}
                        className='px-2 py-2 text-xs text-text-subtle sm:px-3'
                      >
                        뒤로 복귀는 응답 없이 같은 탭에서 뒤로 돌아온 경우예요.
                        응답 미분류는 취소나 오류를 확인할 수 없는 응답이에요.
                        탭을 닫거나 결과가 수집되지 않으면 시작만 남을 수
                        있어요. 미확인은 실패에 포함하지 않아요. 새 분류는 배포
                        전 기록에 소급되지 않아요.
                      </td>
                    </tr>
                  )}
                  {rows.map(({ row, todayCount }) => (
                    <EventRow
                      key={row.id}
                      row={row}
                      view={view}
                      todayCount={todayCount}
                      today={result.today}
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

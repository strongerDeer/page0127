import { ctaLocationLabel, toLoginPromptClicks } from '../lib/gaEvents';
import { AnalyticsDisclosure } from './AnalyticsDisclosure';
import { ShareBars } from './ShareBars';

import type { CtaLocationRow, EventRow, PeriodPair } from '../lib/gaEvents';
import type { DateRange } from '@/shared/lib/admin/dateRange';

type EventFunnelPanelProps = {
  range: DateRange;
  previous: DateRange;
  comparable: boolean;
  excludesToday: boolean;
  events: EventRow[];
  ctaLocations: CtaLocationRow[] | null;
  dbSignups: PeriodPair | null;
};

const n = (v: number) => v.toLocaleString('ko-KR');

export const LoginPromptPanel = ({
  rows,
  range,
}: {
  rows: CtaLocationRow[] | null;
  range: DateRange;
}) => (
  <ShareBars
    title='로그인·가입 버튼을 누른 곳'
    wrapLabels
    caption={`계측 중인 안내 버튼의 클릭 · ${range.from === range.to ? range.from : `${range.from} ~ ${range.to}`}`}
    emptyText={
      rows === null
        ? '버튼별 클릭을 불러오지 못했어요.'
        : '이 기간에 기록된 클릭이 없어요.'
    }
    items={toLoginPromptClicks(rows ?? []).map(
      ({ location, label, count }) => ({
        key: location,
        label,
        value: count,
        display: `${n(count)}회`,
      })
    )}
  />
);

const delta = (pair: PeriodPair) => {
  const change = pair.current - pair.previous;
  return change === 0
    ? '0명'
    : `${change > 0 ? '+' : '−'}${n(Math.abs(change))}명`;
};

const Amount = ({ users, count }: { users: number; count?: number }) => (
  <>
    <span className='block font-medium'>{n(users)}명</span>
    {count !== undefined && (
      <span className='block text-text-subtle'>{n(count)}회</span>
    )}
  </>
);

export const EventFunnelPanel = ({
  range,
  previous,
  comparable,
  excludesToday,
  events,
  ctaLocations,
  dbSignups,
}: EventFunnelPanelProps) => {
  const active = events.filter(
    ({ count, users }) =>
      count.current > 0 ||
      count.previous > 0 ||
      users.current > 0 ||
      users.previous > 0
  );
  return (
    <div className='space-y-3'>
      <section className='rounded-lg border border-line p-3 sm:p-4'>
        <h3 className='text-sm font-medium'>행동별 사용자와 횟수</h3>
        <p className='mt-1 text-xs text-text-subtle'>
          이번 {range.label} · 앞 기간 {previous.label}
          {excludesToday && ' · 두 기간 모두 집계 완료일 기준'}
        </p>
        {active.length === 0 && !dbSignups ? (
          <p className='mt-3 text-xs text-text-subtle'>
            두 기간에 집계된 행동이 없어요.
          </p>
        ) : (
          <table className='mt-2 w-full table-fixed text-xs'>
            <thead className='border-b border-line text-text-subtle'>
              <tr>
                <th scope='col' className='py-2 text-left font-medium'>
                  행동
                </th>
                <th
                  scope='col'
                  className='w-12 py-2 text-right font-medium sm:w-24'
                >
                  이번
                </th>
                <th
                  scope='col'
                  className='w-12 py-2 text-right font-medium sm:w-24'
                >
                  앞 기간
                </th>
                {comparable && (
                  <th
                    scope='col'
                    className='w-12 py-2 text-right font-medium sm:w-24'
                  >
                    인원 차이
                  </th>
                )}
              </tr>
            </thead>
            <tbody className='divide-y divide-line'>
              {dbSignups && (
                <tr>
                  <th scope='row' className='py-2 pr-2 text-left font-semibold'>
                    신규 가입{' '}
                    <span className='font-normal text-text-subtle'>DB</span>
                  </th>
                  <td className='py-2 text-right tabular-nums'>
                    <Amount users={dbSignups.current} />
                  </td>
                  <td className='py-2 text-right tabular-nums'>
                    <Amount users={dbSignups.previous} />
                  </td>
                  {comparable && (
                    <td className='py-2 text-right tabular-nums'>
                      {delta(dbSignups)}
                    </td>
                  )}
                </tr>
              )}
              {active.map((event) => (
                <tr key={event.name}>
                  <th
                    scope='row'
                    title={event.name}
                    className='py-2 pr-2 text-left font-medium'
                  >
                    {event.label}
                  </th>
                  <td className='py-2 text-right tabular-nums'>
                    <Amount
                      users={event.users.current}
                      count={event.count.current}
                    />
                  </td>
                  <td className='py-2 text-right tabular-nums'>
                    <Amount
                      users={event.users.previous}
                      count={event.count.previous}
                    />
                  </td>
                  {comparable && (
                    <td className='py-2 text-right tabular-nums'>
                      {delta(event.users)}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
      <AnalyticsDisclosure title='전체 버튼·배너 클릭 비교'>
        {ctaLocations === null ? (
          <p className='text-xs text-text-subtle'>
            버튼별 클릭 기록을 불러오지 못했어요.
          </p>
        ) : ctaLocations.length === 0 ? (
          <p className='text-xs text-text-subtle'>
            두 기간에 기록된 클릭이 없어요.
          </p>
        ) : (
          <ul className='divide-y divide-line'>
            {ctaLocations
              .filter(({ count }) => count.current > 0 || count.previous > 0)
              .map(({ location, count }) => (
                <li
                  key={location}
                  className='flex items-baseline justify-between gap-2 py-2 text-xs'
                >
                  <span title={location} className='min-w-0 wrap-anywhere'>
                    {ctaLocationLabel(location)}
                  </span>
                  <span className='shrink-0 tabular-nums'>
                    이번 {n(count.current)}회 · 앞 기간 {n(count.previous)}회
                  </span>
                </li>
              ))}
          </ul>
        )}
      </AnalyticsDisclosure>
    </div>
  );
};

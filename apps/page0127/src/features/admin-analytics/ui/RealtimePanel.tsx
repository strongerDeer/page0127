import { Activity } from 'lucide-react';

import type { GaRealtimeResult } from '../api/getGaRealtime';

/** 지난 30분 GA 활동. 페이지를 열 때 조회한다. */
export const RealtimePanel = ({ result }: { result: GaRealtimeResult }) => {
  if (result.status !== 'ok' || result.activeUsers <= 0) return null;

  return (
    <section className='rounded-lg border border-line px-3 py-2.5'>
      <div className='flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center sm:gap-x-4'>
        <div className='flex shrink-0 flex-wrap items-center gap-x-2 gap-y-1'>
          <span className='grid size-7 shrink-0 place-items-center rounded-md bg-emerald-100 text-emerald-900 dark:bg-emerald-900/40 dark:text-emerald-100'>
            <Activity aria-hidden className='size-4' />
          </span>
          <h2 className='text-sm font-semibold text-text-strong'>
            실시간 방문
          </h2>
          <p className='flex items-baseline gap-1.5 whitespace-nowrap text-xs text-text-subtle'>
            <span>지난 30분</span>
            <strong className='text-base font-bold text-text-strong tabular-nums'>
              {result.activeUsers}명
            </strong>
          </p>
        </div>
        {result.pages.length > 0 ? (
          <ul
            aria-label='페이지별 실시간 방문자'
            className='flex min-w-0 flex-1 flex-wrap items-center gap-1.5'
          >
            {result.pages.map((page) => (
              <li
                key={page.title}
                className='inline-flex min-w-0 max-w-full items-center gap-1.5 rounded-md bg-muted px-2 py-1 text-xs'
              >
                <span className='truncate text-text-body' title={page.title}>
                  {page.title}
                </span>
                <span className='shrink-0 font-medium text-text-strong tabular-nums'>
                  {page.users}명
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className='text-xs text-text-subtle'>
            페이지별 기록이 아직 없어요.
          </p>
        )}
      </div>
      {result.events.length > 0 && (
        <p className='mt-2 border-t border-line/60 pt-1.5 text-xs text-text-subtle'>
          <span className='me-2 font-medium text-text-body'>발생한 이벤트</span>
          {result.events.map((event, index) => (
            <span key={event.name}>
              {index > 0 && ' · '}
              {event.label}{' '}
              <span className='tabular-nums'>{event.count}회</span>
            </span>
          ))}
        </p>
      )}
    </section>
  );
};

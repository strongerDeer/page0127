import { CircleAlert, CornerUpLeft, Mouse, MousePointer2 } from 'lucide-react';

import { shortDate } from '@/shared/lib/admin/dateRange';
import { adminPagePath } from '@/shared/lib/admin/pageReference';
import { AdminPageLink } from '@/shared/ui/AdminPageLink';

import {
  CLARITY_PROBLEMS,
  summarizeClarityRange,
  topProblemPages,
} from '../lib/clarity';

import type { ClarityDay } from '../api/getMetricSnapshots';

type ClarityPanelProps = {
  /** null = DB 조회 실패 */
  days: ClarityDay[] | null;
  pageTitles?: ReadonlyMap<string, string>;
};

const pct = (v: number | null) => (v === null ? '—' : `${v.toFixed(1)}%`);

/**
 * Clarity 숫자 — GA 가 "몇 명 왔나"라면 Clarity 는 "와서 헤맸나".
 * 크론이 매일 0시 20분에 어제치를 저장한다(하루 10번 한도라 화면에서는 부르지 않음).
 * 녹화 영상 자체는 Clarity 사이트에서 — 여기서는 어느 페이지를 열어 볼지 고르는 데 쓴다.
 */
export const ClarityPanel = ({ days, pageTitles }: ClarityPanelProps) => {
  if (days === null) {
    return (
      <p className='rounded-lg border border-line p-4 text-sm text-text-subtle'>
        Clarity 숫자를 불러오지 못했어요. (0과는 다른 상태예요 — 서버 로그를
        확인하세요.)
      </p>
    );
  }
  if (days.length === 0) {
    return (
      <p className='rounded-lg border border-line p-4 text-sm text-text-subtle'>
        이 기간에 모은 Clarity 숫자가 아직 없어요. 매일 0시 20분에 어제치를
        모아요(운영 환경 변수 <code>CLARITY_API_TOKEN</code> 필요).{' '}
        <a
          href='https://clarity.microsoft.com/'
          target='_blank'
          rel='noopener noreferrer'
          className='underline'
        >
          Clarity 열기
        </a>
      </p>
    );
  }

  const summary = summarizeClarityRange(days);
  const signals = [
    {
      ...CLARITY_PROBLEMS[0],
      icon: MousePointer2,
      style: 'bg-amber-100 text-amber-900',
    },
    { ...CLARITY_PROBLEMS[1], icon: Mouse, style: 'bg-rose-100 text-rose-900' },
    {
      ...CLARITY_PROBLEMS[2],
      icon: CornerUpLeft,
      style: 'bg-sky-100 text-sky-900',
    },
  ];
  const issues = signals
    .flatMap((signal) =>
      topProblemPages(days, signal.key).map((page) => ({ ...page, signal }))
    )
    .sort((a, b) => b.affected - a.affected || b.sessions - a.sessions);
  const max = Math.max(1, ...summary.daily.map((day) => day.sessions));

  return (
    <div className='min-w-0 space-y-3'>
      <section className='rounded-lg border border-line p-3'>
        <div className='flex flex-wrap items-baseline justify-between gap-1.5'>
          <h3 className='flex items-center gap-2 text-sm font-medium'>
            <CircleAlert aria-hidden className='size-4 text-text-subtle' /> 먼저
            확인할 페이지
          </h3>
          <p className='text-xs text-text-subtle'>
            {summary.days}일치 · 수집 {summary.sessions.toLocaleString('ko-KR')}
            세션
          </p>
        </div>
        {issues.length === 0 ? (
          <p className='mt-3 text-xs text-text-subtle'>
            기록된 클릭·뒤로가기 문제가 없어요.
          </p>
        ) : (
          <>
            <p className='mt-1 text-xs text-text-subtle'>
              문제 추정 세션이 많은 순서예요. 비율은 해당 페이지의 수집 세션
              기준이에요.
            </p>
            <ul className='mt-2 divide-y divide-line'>
              {issues.map(({ path, affected, sessions, signal }) => {
                const Icon = signal.icon;
                const rate = sessions > 0 ? affected / sessions : 0;
                return (
                  <li
                    key={`${signal.key}:${path}`}
                    className='grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 gap-y-1.5 py-2.5 text-xs sm:grid-cols-[minmax(0,1fr)_10rem_8rem]'
                  >
                    <AdminPageLink
                      path={path}
                      title={pageTitles?.get(adminPagePath(path) ?? '')}
                    />
                    <span
                      className={`col-start-1 row-start-2 inline-flex w-fit items-center gap-1 rounded px-1.5 py-0.5 sm:col-auto sm:row-auto ${signal.style}`}
                      title={signal.hint}
                    >
                      <Icon aria-hidden className='size-3.5 shrink-0' />{' '}
                      {signal.label}
                    </span>
                    <div className='col-start-2 row-start-1 row-span-2 text-right tabular-nums sm:col-auto sm:row-auto sm:row-span-1'>
                      <span className='font-semibold'>
                        {affected}/{sessions}세션
                      </span>
                      <span className='ml-1 text-text-subtle'>
                        {(rate * 100).toFixed(0)}%
                      </span>
                      <div
                        aria-hidden
                        className='mt-1.5 h-1.5 overflow-hidden rounded-full bg-line/60'
                      >
                        <div
                          className='h-full rounded-full bg-primary'
                          style={{ width: `${Math.min(1, rate) * 100}%` }}
                        />
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </section>
      <section className='min-w-0 space-y-2 rounded-lg border border-line p-3'>
        <h3 className='text-sm font-medium'>수집 현황</h3>
        <p className='text-xs text-text-subtle'>
          평균 스크롤 {pct(summary.scrollDepth)} · 활성 시간{' '}
          {summary.activeTime === null
            ? '—'
            : `${Math.round(summary.activeTime)}초`}{' '}
          · 봇 제외 {summary.botSessions.toLocaleString('ko-KR')}세션
        </p>
        <p className='text-xs text-text-subtle'>
          {signals
            .map(
              (signal) => `${signal.label} ${pct(summary.problems[signal.key])}`
            )
            .join(' · ')}
        </p>
        <ol
          aria-label='날짜별 수집 세션'
          className='flex items-end gap-2 overflow-x-auto pb-1'
        >
          {summary.daily.map(({ date, sessions }) => (
            <li
              key={date}
              className='min-w-11 flex-1 text-center text-xs tabular-nums'
              title={`${date} · ${sessions}세션`}
            >
              <div className='flex h-24 items-end justify-center border-b border-line'>
                <div className='flex w-full flex-col items-center gap-1'>
                  <span aria-hidden>{sessions}</span>
                  <div
                    aria-hidden
                    className='w-2/3 max-w-8 rounded-t bg-primary'
                    style={{ height: `${(sessions / max) * 64}px` }}
                  />
                </div>
              </div>
              <span className='mt-1 block text-text-subtle'>
                {shortDate(date)}
              </span>
              <span className='sr-only'> {sessions}세션</span>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
};

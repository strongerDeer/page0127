import { CtaAnchor } from '@/shared/lib/analytics/CtaAnchor';
import { cn } from '@/shared/lib/utils';
import { IntentPrefetchLink } from '@/shared/ui/IntentPrefetchLink';

import {
  BOOK_EVENT_KIND_LABEL,
  type BookEventKind,
  type BookEventRow,
  type HolidayTable,
  shiftMonth,
  upcomingGroups,
} from '@/entities/book-calendar';

import { BookCalendarGrid } from './BookCalendarGrid';
import { EntryRow, type EventReviews, KIND_ICON } from './BookEventRows';

// 달 이동 칸 — '1월'·'12월'처럼 글자 수가 달라도 너비가 같게 최소 너비+가운데 정렬
const NAV_ITEM =
  'inline-flex min-w-[3.5rem] justify-center whitespace-nowrap rounded-full px-2 py-2 text-text-subtle hover:bg-muted md:min-w-[4.25rem] md:px-3';

/** 칩 — 주소 ?k= 로 고른다(자바스크립트 없이 링크만) */
export type BookCalendarFilter = 'all' | BookEventKind;
export const BOOK_CALENDAR_FILTERS: readonly BookCalendarFilter[] = [
  'all',
  'event',
  'exhibition',
  'day',
];
const FILTER_LABEL: Record<BookCalendarFilter, string> = {
  all: '전체',
  ...BOOK_EVENT_KIND_LABEL,
};

type BookCalendarMonthProps = {
  events: BookEventRow[];
  reviews: EventReviews;
  /** 보고 있는 달 'YYYY-MM' */
  month: string;
  /** 오늘(KST) 'YYYY-MM-DD' */
  today: string;
  filter: BookCalendarFilter;
  /** 캘린더형(기본) / 리스트형 — 주소 ?v=list (2026-12-26 HJ: '책 달력'이니 달력부터) */
  view: BookCalendarView;
  /** 빠진 일정 제보 창구(문의와 같은 카카오톡 오픈채팅) — 없으면 줄을 안 그린다 */
  reportUrl?: string;
  /** 보고 있는 달의 그 해 공휴일 표(월 달력에서만 씀) */
  holidays: HolidayTable;
};

export type BookCalendarView = 'list' | 'calendar';

const GroupHeading = ({
  id,
  count,
  children,
}: {
  id: string;
  count: number;
  children: React.ReactNode;
}) => (
  <h2
    id={id}
    className='flex items-baseline gap-2 border-b border-line pb-2 text-lg font-bold text-text-strong'
  >
    {children}
    <span className='text-xs font-normal text-text-subtle'>{count}개</span>
  </h2>
);

/**
 * 책 달력(/book-calendar) — 월 달력(기본) / 다가오는 일정(?v=list) — 서버 컴포넌트.
 * 달 이동·칩은 모두 주소(?m=·?k=)를 바꾸는 링크라 자바스크립트 없이 동작하고, 다른 달도 링크로 공유된다.
 */
export const BookCalendarMonth = ({
  events,
  reviews,
  month,
  today,
  filter,
  view,
  reportUrl,
  holidays,
}: BookCalendarMonthProps) => {
  const pick = (rows: BookEventRow[]) =>
    filter === 'all' ? rows : rows.filter((r) => r.kind === filter);
  const isThisMonth = month === today.slice(0, 7);
  const isCalendar = view === 'calendar';
  const nextMonth = shiftMonth(month, 1);
  // 다가오는 일정 — 진행 중 1번 + 일정 있는 달만 월별 + 지난 일정(접음)
  const upcoming = isCalendar ? null : upcomingGroups(pick(events), today);

  const [y, m] = month.split('-').map(Number);
  const href = (
    nextM: string,
    k: BookCalendarFilter = filter,
    v: BookCalendarView = view
  ) => {
    const params = new URLSearchParams();
    if (nextM !== today.slice(0, 7)) params.set('m', nextM);
    if (k !== 'all') params.set('k', k);
    if (v !== 'calendar') params.set('v', v);
    const qs = params.toString();
    return qs ? `/book-calendar?${qs}` : '/book-calendar';
  };
  const monthLabel = (key: string) => `${Number(key.slice(5, 7))}월`;

  return (
    <div className='page-width mx-auto py-6'>
      <div className='flex flex-wrap items-baseline justify-between gap-x-3 gap-y-2'>
        <h1 className='whitespace-nowrap text-2xl font-bold text-text-strong'>
          {isCalendar ? `${y}년 ${m}월 책 달력` : '책 달력'}
        </h1>
        {/* 달 이동은 월 달력에서만 — 다가오는 일정은 달 구분 없이 이어 붙인다. 세 칸을 늘 그려 둔다 — 이번 달엔 '이번 달'을 글자로만 두어 버튼 위치·크기가 달마다 안 흔들리게(2026-12-05 HJ) */}
        {isCalendar && (
          <nav
            aria-label='다른 달'
            className='flex shrink-0 gap-1 text-sm tabular-nums'
          >
            <IntentPrefetchLink
              href={href(shiftMonth(month, -1))}
              className={NAV_ITEM}
              scroll={false}
            >
              ‹ {monthLabel(shiftMonth(month, -1))}
            </IntentPrefetchLink>
            {isThisMonth ? (
              <span
                aria-current='date'
                className={cn(
                  NAV_ITEM,
                  'font-semibold text-text-strong hover:bg-transparent'
                )}
              >
                이번 달
              </span>
            ) : (
              <IntentPrefetchLink
                href={href(today.slice(0, 7))}
                className={NAV_ITEM}
                scroll={false}
              >
                이번 달
              </IntentPrefetchLink>
            )}
            <IntentPrefetchLink
              href={href(nextMonth)}
              className={NAV_ITEM}
              scroll={false}
            >
              {monthLabel(nextMonth)} ›
            </IntentPrefetchLink>
          </nav>
        )}
      </div>
      <p className='mt-1 text-sm text-text-subtle'>
        {isCalendar
          ? '도서전·책 전시·책 기념일을 모았어요. 날짜를 누르면 그날 일정만 보여 드려요.'
          : '지금 열린 전시부터 다가오는 도서전과 책 기념일까지 한 번에 모았어요.'}
      </p>

      <div className='mt-4 flex flex-wrap items-center justify-between gap-2'>
        <nav aria-label='종류' className='flex flex-wrap gap-1.5'>
          {BOOK_CALENDAR_FILTERS.map((k) => (
            <IntentPrefetchLink
              key={k}
              href={href(month, k)}
              scroll={false}
              aria-current={k === filter ? 'true' : undefined}
              className={cn(
                'inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-xs',
                k === filter
                  ? 'border-text-strong bg-text-strong text-card'
                  : 'border-line text-text-subtle hover:bg-muted'
              )}
            >
              {k !== 'all' &&
                (() => {
                  const Icon = KIND_ICON[k];
                  return <Icon aria-hidden className='size-3.5' />;
                })()}
              {FILTER_LABEL[k]}
            </IntentPrefetchLink>
          ))}
        </nav>
        <nav
          aria-label='보기'
          className='flex rounded-full border border-line p-0.5 text-xs'
        >
          {(['calendar', 'list'] as const).map((v) => (
            <IntentPrefetchLink
              key={v}
              href={href(month, filter, v)}
              scroll={false}
              aria-current={v === view ? 'true' : undefined}
              className={cn(
                'rounded-full px-3 py-1',
                v === view
                  ? 'bg-text-strong text-card'
                  : 'text-text-subtle hover:bg-muted'
              )}
            >
              {v === 'list' ? '다가오는 일정' : '월 달력'}
            </IntentPrefetchLink>
          ))}
        </nav>
      </div>

      {isCalendar ? (
        <BookCalendarGrid
          events={pick(events)}
          reviews={reviews}
          month={month}
          today={today}
          allMonthLabel={`${monthLabel(month)} 전체 일정`}
          holidays={holidays}
        />
      ) : upcoming &&
        upcoming.ongoing.length === 0 &&
        upcoming.months.length === 0 ? (
        <p className='mt-6 rounded-xl border border-dashed border-line p-6 text-center text-sm text-text-subtle'>
          다가오는 일정이 아직 없어요. 새 소식이 나오면 바로 채워 둘게요.
        </p>
      ) : (
        upcoming && (
          <>
            {upcoming.ongoing.length > 0 && (
              <section aria-labelledby='ongoing' className='mt-6'>
                <GroupHeading id='ongoing' count={upcoming.ongoing.length}>
                  지금 진행 중
                </GroupHeading>
                <ul className='border-b border-line'>
                  {upcoming.ongoing.map((e) => (
                    <EntryRow
                      key={`${e.row.id}-${e.occurrence.start}`}
                      entry={e}
                      review={reviews[e.row.id]}
                      today={today}
                    />
                  ))}
                </ul>
              </section>
            )}
            {upcoming.months.map(({ month: mk, entries }) => (
              <section key={mk} aria-labelledby={`m-${mk}`} className='mt-8'>
                <GroupHeading id={`m-${mk}`} count={entries.length}>
                  {mk.slice(0, 4)}년 {Number(mk.slice(5, 7))}월
                </GroupHeading>
                <ul className='border-b border-line'>
                  {entries.map((e) => (
                    <EntryRow
                      key={`${e.type}-${e.row.id}-${e.date}`}
                      entry={e}
                      review={reviews[e.row.id]}
                      today={today}
                    />
                  ))}
                </ul>
              </section>
            ))}
            {upcoming.past.length > 0 && (
              <details className='group mt-8'>
                <summary className='cursor-pointer text-sm text-text-subtle hover:text-text-strong'>
                  지난 일정 보기 ({upcoming.past.length})
                </summary>
                <ul className='mt-2 border-b border-line opacity-70'>
                  {upcoming.past.map((e) => (
                    <EntryRow
                      key={`past-${e.row.id}-${e.occurrence.start}`}
                      entry={e}
                      review={reviews[e.row.id]}
                      today={today}
                    />
                  ))}
                </ul>
              </details>
            )}
          </>
        )
      )}

      {/* 데이터는 HJ가 어드민에 손으로 넣는다 — 빠진 걸 방문자가 알려 주는 길(2026-12-05 HJ, 문의와 같은 카카오톡) */}
      {reportUrl && (
        <p className='mt-8 border-t border-line pt-4 text-center text-sm text-text-subtle'>
          빠진 도서전·책 전시가 있나요?{' '}
          <CtaAnchor
            location='book_event_report'
            href={reportUrl}
            target='_blank'
            rel='noopener noreferrer'
            className='font-medium text-text-strong underline underline-offset-2'
          >
            카카오톡으로 알려 주세요
          </CtaAnchor>
        </p>
      )}
    </div>
  );
};

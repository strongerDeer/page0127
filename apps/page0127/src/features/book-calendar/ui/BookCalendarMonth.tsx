import Link from 'next/link';

import { cn } from '@/shared/lib/utils';

import {
  BOOK_EVENT_KIND_LABEL,
  type BookEventKind,
  type BookEventRow,
  monthEntries,
  ongoingExhibitions,
  shiftMonth,
  shortDate,
} from '@/entities/book-calendar';

import { BookCalendarGrid } from './BookCalendarGrid';
import { EntryRow, ExternalLink } from './BookEventRows';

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
  /** 보고 있는 달 'YYYY-MM' */
  month: string;
  /** 오늘(KST) 'YYYY-MM-DD' */
  today: string;
  filter: BookCalendarFilter;
  /** 리스트형(기본) / 캘린더형 — 주소 ?v=calendar */
  view: BookCalendarView;
  /** 빠진 일정 제보 창구(문의와 같은 카카오톡 오픈채팅) — 없으면 줄을 안 그린다 */
  reportUrl?: string;
};

export type BookCalendarView = 'list' | 'calendar';

/**
 * 책 달력 한 달 목록(/book-calendar) — 서버 컴포넌트.
 * 달 이동·칩은 모두 주소(?m=·?k=)를 바꾸는 링크라 자바스크립트 없이 동작하고, 다른 달도 링크로 공유된다.
 */
export const BookCalendarMonth = ({
  events,
  month,
  today,
  filter,
  view,
  reportUrl,
}: BookCalendarMonthProps) => {
  const pick = (rows: BookEventRow[]) =>
    filter === 'all' ? rows : rows.filter((r) => r.kind === filter);
  const entries = monthEntries(pick(events), month);
  const isThisMonth = month === today.slice(0, 7);
  // "지금 열리는 전시"는 이번 달을 볼 때만 — 다른 달에선 그 달 목록에 이미 있다
  const ongoing =
    view === 'list' &&
    isThisMonth &&
    (filter === 'all' || filter === 'exhibition')
      ? ongoingExhibitions(events, today)
      : [];
  const nextMonth = shiftMonth(month, 1);
  const nextPreview = monthEntries(pick(events), nextMonth).find(
    (e) => e.type === 'period'
  );

  const [y, m] = month.split('-').map(Number);
  const href = (
    nextM: string,
    k: BookCalendarFilter = filter,
    v: BookCalendarView = view
  ) => {
    const params = new URLSearchParams();
    if (nextM !== today.slice(0, 7)) params.set('m', nextM);
    if (k !== 'all') params.set('k', k);
    if (v !== 'list') params.set('v', v);
    const qs = params.toString();
    return qs ? `/book-calendar?${qs}` : '/book-calendar';
  };
  const monthLabel = (key: string) => `${Number(key.slice(5, 7))}월`;

  return (
    <div className='page-width mx-auto py-6'>
      <div className='flex items-baseline justify-between gap-3'>
        <h1 className='whitespace-nowrap text-2xl font-bold text-text-strong'>
          {y}년 {m}월
        </h1>
        {/* 세 칸을 늘 그려 둔다 — 이번 달엔 '이번 달'을 글자로만 두어 버튼 위치·크기가 달마다 안 흔들리게(2026-12-05 HJ) */}
        <nav
          aria-label='다른 달'
          className='flex shrink-0 gap-1 text-sm tabular-nums'
        >
          <Link
            href={href(shiftMonth(month, -1))}
            className={NAV_ITEM}
            scroll={false}
          >
            ‹ {monthLabel(shiftMonth(month, -1))}
          </Link>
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
            <Link
              href={href(today.slice(0, 7))}
              className={NAV_ITEM}
              scroll={false}
            >
              이번 달
            </Link>
          )}
          <Link href={href(nextMonth)} className={NAV_ITEM} scroll={false}>
            {monthLabel(nextMonth)} ›
          </Link>
        </nav>
      </div>
      <p className='mt-1 text-sm text-text-subtle'>
        도서전·책 전시·책 기념일을 모았어요. 무언가 있는 날엔 오늘의 문장 위에도
        한 줄로 알려 드려요.
      </p>

      <div className='mt-4 flex flex-wrap items-center justify-between gap-2'>
        <nav aria-label='종류' className='flex flex-wrap gap-1.5'>
          {BOOK_CALENDAR_FILTERS.map((k) => (
            <Link
              key={k}
              href={href(month, k)}
              scroll={false}
              aria-current={k === filter ? 'true' : undefined}
              className={cn(
                'rounded-full border px-3 py-1.5 text-xs',
                k === filter
                  ? 'border-text-strong bg-text-strong text-card'
                  : 'border-line text-text-subtle hover:bg-muted'
              )}
            >
              {FILTER_LABEL[k]}
            </Link>
          ))}
        </nav>
        <nav
          aria-label='보기'
          className='flex rounded-full border border-line p-0.5 text-xs'
        >
          {(['list', 'calendar'] as const).map((v) => (
            <Link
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
              {v === 'list' ? '리스트' : '캘린더'}
            </Link>
          ))}
        </nav>
      </div>

      {ongoing.length > 0 && (
        <section
          aria-labelledby='ongoing-exhibitions'
          className='tint-blue mt-6 rounded-xl p-4'
        >
          <h2
            id='ongoing-exhibitions'
            className='text-sm font-semibold text-text-strong'
          >
            지금 열리는 전시
          </h2>
          <ul className='mt-2 flex flex-col gap-2'>
            {ongoing.map(({ row, occurrence }) => (
              <li key={row.id} className='text-sm text-text-strong'>
                <span className='font-medium'>{row.title}</span>
                <span className='ml-2 text-xs text-text-subtle'>
                  {row.place ? `${row.place} · ` : ''}~
                  {shortDate(occurrence.end)}
                </span>
                {row.link_url && (
                  <span className='ml-2 text-xs'>
                    <ExternalLink href={row.link_url}>보기</ExternalLink>
                  </span>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {view === 'calendar' ? (
        <BookCalendarGrid events={pick(events)} month={month} today={today} />
      ) : entries.length > 0 ? (
        <ul className='mt-6 border-b border-line'>
          {entries.map((e) => (
            <EntryRow
              key={`${e.type}-${e.row.id}-${e.date}`}
              entry={e}
              today={today}
            />
          ))}
        </ul>
      ) : (
        <p className='mt-6 rounded-xl border border-dashed border-line p-6 text-center text-sm text-text-subtle'>
          {monthLabel(month)}엔 아직 모아 둔 일정이 없어요. 새 소식이 나오면
          바로 채워 둘게요.
        </p>
      )}

      {nextPreview && (
        <p className='mt-4 text-sm text-text-subtle'>
          다음 달 미리 보기:{' '}
          <Link
            href={href(nextMonth)}
            className='text-text-strong underline-offset-2 hover:underline'
            scroll={false}
          >
            {shortDate(nextPreview.date)} {nextPreview.row.title}
          </Link>
        </p>
      )}

      {/* 데이터는 HJ가 어드민에 손으로 넣는다 — 빠진 걸 방문자가 알려 주는 길(2026-12-05 HJ, 문의와 같은 카카오톡) */}
      {reportUrl && (
        <p className='mt-8 border-t border-line pt-4 text-center text-sm text-text-subtle'>
          빠진 도서전·책 전시가 있나요?{' '}
          <a
            href={reportUrl}
            target='_blank'
            rel='noopener noreferrer'
            className='font-medium text-text-strong underline underline-offset-2'
          >
            카카오톡으로 알려 주세요
          </a>
        </p>
      )}
    </div>
  );
};

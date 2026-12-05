import Link from 'next/link';

import { cn } from '@/shared/lib/utils';

import {
  BOOK_EVENT_KIND_LABEL,
  type BookEventKind,
  type BookEventRow,
  monthEntries,
  type MonthEntry,
  ongoingExhibitions,
  shiftMonth,
  shortDate,
  TICKET_ENTRY_LABEL,
} from '@/entities/book-calendar';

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

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];
const weekday = (key: string) =>
  WEEKDAYS[new Date(`${key}T00:00:00Z`).getUTCDay()];
const dayOf = (key: string) => Number(key.slice(8, 10));

const TAG_CLASS: Record<BookEventKind | 'ticket', string> = {
  ticket: 'bg-[#fbe7cf] text-[#9a5300]',
  event: 'bg-[#fbe7cf] text-[#9a5300]',
  exhibition: 'tint-blue text-text-strong',
  day: 'bg-muted text-text-strong',
};

const Tag = ({
  kind,
  label,
}: {
  kind: keyof typeof TAG_CLASS;
  label: string;
}) => (
  <span
    className={cn(
      'mr-1.5 inline-block rounded px-1.5 align-[1px] text-[11px] font-bold leading-5',
      TAG_CLASS[kind]
    )}
  >
    {label}
  </span>
);

const ExternalLink = ({
  href,
  children,
}: {
  href: string;
  children: React.ReactNode;
}) => (
  <a
    href={href}
    target='_blank'
    rel='noopener noreferrer'
    className='text-primary underline-offset-2 hover:underline'
  >
    {children} ↗
  </a>
);

/** 행사·전시 줄 아래 예매 안내 — "얼리버드 ~5/20 · 9,000원 · 예매하기" */
const TicketLine = ({ row, today }: { row: BookEventRow; today: string }) => {
  const parts: string[] = [];
  if (row.early_bird_ends_on && row.early_bird_ends_on >= today)
    parts.push(
      row.early_bird_starts_on && row.early_bird_starts_on > today
        ? `얼리버드 ${shortDate(row.early_bird_starts_on)}~${shortDate(row.early_bird_ends_on)}`
        : `얼리버드 ~${shortDate(row.early_bird_ends_on)}`
    );
  if (row.ticket_starts_on && row.ticket_starts_on > today)
    parts.push(`예매 ${shortDate(row.ticket_starts_on)}부터`);
  if (row.price_note) parts.push(row.price_note);
  if (parts.length === 0 && !row.ticket_url) return null;
  return (
    <p className='mt-1 text-xs text-text-subtle'>
      {parts.join(' · ')}
      {row.ticket_url && (
        <>
          {parts.length > 0 && ' · '}
          <ExternalLink href={row.ticket_url}>예매하기</ExternalLink>
        </>
      )}
    </p>
  );
};

const EntryRow = ({ entry, today }: { entry: MonthEntry; today: string }) => {
  const { row } = entry;
  if (entry.type !== 'period') {
    // 예매 날짜 줄 — 행사 이름과 예매 링크만
    return (
      <li className='grid grid-cols-[56px_minmax(0,1fr)] gap-3 border-t border-line py-3'>
        <DateCell start={entry.date} end={entry.date} />
        <div>
          <p className='text-sm font-semibold text-text-strong'>
            <Tag kind='ticket' label='예매' />
            {row.title} {TICKET_ENTRY_LABEL[entry.type]}
          </p>
          {row.ticket_url && (
            <p className='mt-1 text-xs'>
              <ExternalLink href={row.ticket_url}>예매하기</ExternalLink>
            </p>
          )}
        </div>
      </li>
    );
  }
  const { occurrence } = entry;
  return (
    <li className='grid grid-cols-[56px_minmax(0,1fr)] gap-3 border-t border-line py-3'>
      <DateCell
        start={occurrence.start}
        end={occurrence.end}
        monthStart={entry.date}
      />
      <div>
        <p className='text-sm font-semibold text-text-strong'>
          <Tag kind={row.kind} label={BOOK_EVENT_KIND_LABEL[row.kind]} />
          {row.title}
        </p>
        {(row.summary || row.place) && (
          <p className='mt-0.5 text-xs text-text-subtle'>
            {[row.place, row.summary].filter(Boolean).join(' · ')}
          </p>
        )}
        {row.link_url && (
          <p className='mt-1 text-xs'>
            <ExternalLink href={row.link_url}>공식 페이지</ExternalLink>
          </p>
        )}
        <TicketLine row={row} today={today} />
      </div>
    </li>
  );
};

/** 날짜 칸 — 하루면 "23 / 목", 기간이면 "16~20 / 수~일", 지난달에 시작했으면 "~30 / 6/10부터" */
const DateCell = ({
  start,
  end,
  monthStart,
}: {
  start: string;
  end: string;
  monthStart?: string;
}) => {
  const startedBefore = monthStart && monthStart !== start;
  const sameMonth = start.slice(0, 7) === end.slice(0, 7);
  let big: string;
  let small: string;
  if (start === end) {
    big = String(dayOf(start));
    small = weekday(start);
  } else if (startedBefore) {
    big = `~${sameMonth ? dayOf(end) : shortDate(end)}`;
    small = `${shortDate(start)}부터`;
  } else {
    big = sameMonth ? `${dayOf(start)}~${dayOf(end)}` : `${dayOf(start)}~`;
    small = sameMonth
      ? `${weekday(start)}~${weekday(end)}`
      : `~${shortDate(end)}`;
  }
  return (
    <div className='text-text-strong'>
      <p className='whitespace-nowrap font-serif text-base font-bold leading-tight'>
        {big}
      </p>
      <p className='whitespace-nowrap text-[11px] text-text-subtle'>{small}</p>
    </div>
  );
};

type BookCalendarMonthProps = {
  events: BookEventRow[];
  /** 보고 있는 달 'YYYY-MM' */
  month: string;
  /** 오늘(KST) 'YYYY-MM-DD' */
  today: string;
  filter: BookCalendarFilter;
};

/**
 * 책 달력 한 달 목록(/book-calendar) — 서버 컴포넌트.
 * 달 이동·칩은 모두 주소(?m=·?k=)를 바꾸는 링크라 자바스크립트 없이 동작하고, 다른 달도 링크로 공유된다.
 */
export const BookCalendarMonth = ({
  events,
  month,
  today,
  filter,
}: BookCalendarMonthProps) => {
  const pick = (rows: BookEventRow[]) =>
    filter === 'all' ? rows : rows.filter((r) => r.kind === filter);
  const entries = monthEntries(pick(events), month);
  const isThisMonth = month === today.slice(0, 7);
  // "지금 열리는 전시"는 이번 달을 볼 때만 — 다른 달에선 그 달 목록에 이미 있다
  const ongoing =
    isThisMonth && (filter === 'all' || filter === 'exhibition')
      ? ongoingExhibitions(events, today)
      : [];
  const nextMonth = shiftMonth(month, 1);
  const nextPreview = monthEntries(pick(events), nextMonth).find(
    (e) => e.type === 'period'
  );

  const [y, m] = month.split('-').map(Number);
  const href = (nextM: string, k: BookCalendarFilter = filter) => {
    const params = new URLSearchParams();
    if (nextM !== today.slice(0, 7)) params.set('m', nextM);
    if (k !== 'all') params.set('k', k);
    const qs = params.toString();
    return qs ? `/book-calendar?${qs}` : '/book-calendar';
  };
  const monthLabel = (key: string) => `${Number(key.slice(5, 7))}월`;

  return (
    <div className='page-width mx-auto max-w-[720px] py-6'>
      <div className='flex items-baseline justify-between gap-3'>
        <h1 className='font-serif text-2xl font-bold text-text-strong'>
          {y}년 {m}월
        </h1>
        <nav aria-label='다른 달' className='flex gap-1 text-sm'>
          <Link
            href={href(shiftMonth(month, -1))}
            className='rounded-full px-3 py-2 text-text-subtle hover:bg-muted'
            scroll={false}
          >
            ‹ {monthLabel(shiftMonth(month, -1))}
          </Link>
          {!isThisMonth && (
            <Link
              href={href(today.slice(0, 7))}
              className='rounded-full px-3 py-2 text-text-subtle hover:bg-muted'
              scroll={false}
            >
              이번 달
            </Link>
          )}
          <Link
            href={href(nextMonth)}
            className='rounded-full px-3 py-2 text-text-subtle hover:bg-muted'
            scroll={false}
          >
            {monthLabel(nextMonth)} ›
          </Link>
        </nav>
      </div>
      <p className='mt-1 text-sm text-text-subtle'>
        도서전·책 전시·책 기념일을 모았어요. 무언가 있는 날엔 오늘의 문장 위에도
        한 줄로 알려 드려요.
      </p>

      <nav aria-label='종류' className='mt-4 flex flex-wrap gap-1.5'>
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

      {entries.length > 0 ? (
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
    </div>
  );
};

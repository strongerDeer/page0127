import Image from 'next/image';
import Link from 'next/link';

import {
  ArrowRight,
  CalendarHeart,
  Landmark,
  Ticket,
  Users,
} from 'lucide-react';

import { CtaAnchor } from '@/shared/lib/analytics/CtaAnchor';
import { cn } from '@/shared/lib/utils';

import {
  BOOK_EVENT_KIND_LABEL,
  type BookEventKind,
  type BookEventRow,
  calendarEntryId,
  type MonthEntry,
  shortDate,
  TICKET_ENTRY_LABEL,
} from '@/entities/book-calendar';

import type { CtaLocation } from '@/shared/lib/analytics/trackEvent';

import { CalendarPosterImage } from './CalendarPosterImage';

/**
 * 책 달력 한 줄 그림 — 목록 보기(서버)와 캘린더형 보기의 날짜 패널(클라이언트)이 함께 쓴다.
 * 'use client' 도, 서버 전용 코드도 없어서 양쪽에서 가져다 쓸 수 있다.
 */
export const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];
const weekday = (key: string) =>
  WEEKDAYS[new Date(`${key}T00:00:00Z`).getUTCDay()];
const dayOf = (key: string) => Number(key.slice(8, 10));

export const TAG_CLASS: Record<BookEventKind | 'ticket', string> = {
  ticket: 'bg-[#fbe7cf] text-[#9a5300]',
  event: 'bg-[#fbe7cf] text-[#9a5300]',
  exhibition: 'tint-blue text-text-strong',
  day: 'bg-muted text-text-strong',
};

/** 종류별 아이콘 — 행사=사람들, 전시=건물, 기념일=달력+하트, 예매=티켓 (2026-12-05 HJ: 아이콘으로 구분) */
export const KIND_ICON = {
  event: Users,
  exhibition: Landmark,
  day: CalendarHeart,
  ticket: Ticket,
} as const;

export const Tag = ({
  kind,
  label,
}: {
  kind: keyof typeof TAG_CLASS;
  label: string;
}) => {
  const Icon = KIND_ICON[kind];
  return (
    <span
      className={cn(
        'mr-1.5 inline-flex items-center gap-1 rounded px-1.5 align-[1px] text-[11px] font-bold leading-5',
        TAG_CLASS[kind]
      )}
    >
      <Icon aria-hidden className='size-3' />
      {label}
    </span>
  );
};

export const ExternalLink = ({
  href,
  location,
  children,
}: {
  href: string;
  /** cta_click 의 location — 어느 링크를 눌렀는지 센다(2026-12-05) */
  location: CtaLocation;
  children: React.ReactNode;
}) => (
  <CtaAnchor
    location={location}
    href={href}
    target='_blank'
    rel='noopener noreferrer'
    className='text-primary underline-offset-2 hover:underline'
  >
    {children} ↗
  </CtaAnchor>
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
          <ExternalLink href={row.ticket_url} location='book_event_ticket'>
            예매하기
          </ExternalLink>
        </>
      )}
    </p>
  );
};

type EventReview = { href: string; title: string; image: string | null };
export type EventReviews = Partial<Record<string, EventReview>>;

type EntryRowProps = {
  entry: MonthEntry;
  today: string;
  review?: EventReview;
  /**
   * list — 다가오는 일정 한 줄: [날짜][제목][포스터]. 포스터는 오른쪽, 없으면 칸 없이(12/5 HJ: 왼쪽에 빈칸이 생겨 어색해서 오른쪽으로).
   * panel — 캘린더 오른쪽 패널: [제목·날짜 글자][포스터]. 좁아서 날짜 칸을 따로 두지 않는다.
   */
  variant?: 'list' | 'panel';
};

export const EntryRow = ({
  entry,
  today,
  review,
  variant = 'list',
}: EntryRowProps) => {
  const { row } = entry;
  const isPanel = variant === 'panel';
  const hasPoster = entry.type === 'period' && !!entry.row.poster_url;
  const rowClass = cn(
    'grid scroll-mt-24 gap-3 border-t border-line py-3 target:bg-primary/5',
    isPanel
      ? cn(
          'px-4 first:border-t-0',
          hasPoster ? 'grid-cols-[minmax(0,1fr)_auto]' : 'grid-cols-1'
        )
      : hasPoster
        ? 'grid-cols-[56px_minmax(0,1fr)_auto]'
        : 'grid-cols-[56px_minmax(0,1fr)]'
  );

  if (entry.type !== 'period') {
    // 예매 날짜 줄 — 행사 이름과 예매 링크만
    return (
      <li
        id={isPanel ? undefined : calendarEntryId(entry)}
        className={rowClass}
      >
        {!isPanel && <DateCell start={entry.date} end={entry.date} />}
        <div>
          <p className='text-sm font-semibold text-text-strong'>
            <Tag kind='ticket' label='예매' />
            {row.title} {TICKET_ENTRY_LABEL[entry.type]}
          </p>
          {isPanel && (
            <p className='mt-0.5 text-xs text-text-subtle'>
              {shortDate(entry.date)}
            </p>
          )}
          {row.ticket_url && (
            <p className='mt-1 text-xs'>
              <ExternalLink href={row.ticket_url} location='book_event_ticket'>
                예매하기
              </ExternalLink>
            </p>
          )}
        </div>
      </li>
    );
  }
  const { occurrence } = entry;
  const period =
    occurrence.start === occurrence.end
      ? shortDate(occurrence.start)
      : `${shortDate(occurrence.start)}~${shortDate(occurrence.end)}`;
  return (
    <li id={isPanel ? undefined : calendarEntryId(entry)} className={rowClass}>
      {!isPanel && (
        <DateCell
          start={occurrence.start}
          end={occurrence.end}
          monthStart={entry.date}
        />
      )}
      <div>
        <p className='text-sm font-semibold text-text-strong'>
          <Tag kind={row.kind} label={BOOK_EVENT_KIND_LABEL[row.kind]} />
          {row.title}
        </p>
        {(row.summary || row.place || isPanel) && (
          <p className='mt-0.5 text-xs text-text-subtle'>
            {[row.place, row.summary, isPanel ? period : null]
              .filter(Boolean)
              .join(' · ')}
          </p>
        )}
        {row.link_url && (
          <p className='mt-1 text-xs'>
            <ExternalLink href={row.link_url} location='book_event_link'>
              공식 페이지
            </ExternalLink>
          </p>
        )}
        <TicketLine row={row} today={today} />
        {review && (
          <Link
            href={review.href}
            className='mt-2 flex items-center gap-2 rounded-xl border border-line p-2 text-text-strong hover:border-primary focus-visible:outline-2 focus-visible:outline-primary'
          >
            {review.image && (
              <Image
                src={review.image}
                alt=''
                width={44}
                height={44}
                unoptimized
                className='size-11 shrink-0 rounded-md object-cover'
              />
            )}
            <span className='min-w-0 flex-1'>
              <span className='block text-sm font-semibold break-keep'>
                {review.title}
              </span>
              <span className='block text-xs text-text-subtle'>
                전시장 동선과 사진·영상
              </span>
            </span>
            <ArrowRight aria-hidden className='size-4 shrink-0 text-primary' />
          </Link>
        )}
      </div>
      {row.poster_url && (
        <Poster row={row} posterUrl={row.poster_url} compact={isPanel} />
      )}
    </li>
  );
};

/**
 * 포스터 썸네일(오른쪽) — 누르면 공식 페이지, 없으면 포스터 원본을 새 창으로.
 * 어드민이 800px WEBP 로 미리 줄여 올린 우리 버킷 그림만 들어온다 → unoptimized(변환 한도를 쓰지 않는다).
 */
const Poster = ({
  row,
  posterUrl,
  compact,
}: {
  row: BookEventRow;
  posterUrl: string;
  /** 패널처럼 좁은 곳 — 폰·PC 모두 같은 작은 크기 */
  compact?: boolean;
}) => (
  <CtaAnchor
    location='book_event_poster'
    href={row.link_url ?? posterUrl}
    target='_blank'
    rel='noopener noreferrer'
    aria-label={`${row.title} ${row.link_url ? '공식 페이지' : '포스터 크게 보기'}`}
    className={cn(
      'relative block aspect-[3/4] shrink-0 overflow-hidden rounded border border-line bg-muted',
      compact ? 'w-14' : 'w-16 md:w-20'
    )}
  >
    {compact ? (
      <CalendarPosterImage
        key={posterUrl}
        src={posterUrl}
        alt={`${row.title} 포스터`}
      />
    ) : (
      <Image
        src={posterUrl}
        alt={`${row.title} 포스터`}
        fill
        sizes='80px'
        unoptimized
        className='object-cover'
      />
    )}
  </CtaAnchor>
);

/** 날짜 칸 — 하루면 "23 / 목", 기간이면 "16~20 / 수~일", 지난달에 시작했으면 "~30 / 6/10부터" */
export const DateCell = ({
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
      <p className='whitespace-nowrap text-base font-bold tabular-nums leading-tight'>
        {big}
      </p>
      <p className='whitespace-nowrap text-[11px] text-text-subtle'>{small}</p>
    </div>
  );
};

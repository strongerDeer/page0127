'use client';

import { type CSSProperties, useRef, useState } from 'react';

import { cn } from '@/shared/lib/utils';

import {
  type BookEventRow,
  dayEntries,
  exhibitionOpenCount,
  holidayName,
  type HolidayTable,
  isRedDay,
  monthEntries,
  type MonthEntry,
  monthGrid,
  ongoingExhibitions,
  shortDate,
  weekBars,
} from '@/entities/book-calendar';

import { panelScrollDelta } from '../lib/panelScrollDelta';
import {
  EntryRow,
  type EventReviews,
  KIND_ICON,
  WEEKDAYS,
} from './BookEventRows';

/**
 * 막대 색 — 행사·예매는 주황, 전시는 파랑, 기념일은 남색(목록 꼬리표와 같은 계열).
 * 폰은 글자 없이 가는 진한 선, PC 는 옅은 바탕에 글자.
 */
const BAR_CLASS = {
  ticket:
    'bg-[#e08a1e]/80 md:bg-[#e08a1e]/15 md:text-[#9a5a0c] dark:md:text-[#f0b56a]',
  event:
    'bg-[#e08a1e]/80 md:bg-[#e08a1e]/15 md:text-[#9a5a0c] dark:md:text-[#f0b56a]',
  exhibition:
    'bg-[#2d78db]/80 md:bg-[#2d78db]/15 md:text-[#1f5fae] dark:md:text-[#8fb8f0]',
  day: 'bg-[#5b6b85]/80 md:bg-[#5b6b85]/15 md:text-text-strong',
} as const;

const RED_DAY_TEXT = 'text-[#c23c38] dark:text-[color:var(--red-400)]';

/** PC 월 달력 높이(px) — 요일 줄 26 + 주마다 칸 128(md:min-h-[128px]). 칸 높이를 바꾸면 같이 바꾼다 */
const WEEKDAY_ROW_PX = 26;
const WEEK_ROW_PX = 128;

/** "지금 열리는 전시" 패널에 처음 보이는 개수 — 나머지는 "+N개 더 보기" */
const ONGOING_PREVIEW = 3;

/** 칸에 쌓는 막대 줄 수 — 넘치면 칸 아래 "+N"(PC) */
const MAX_LANES = 3;

const markKind = (e: MonthEntry) =>
  e.type === 'period' ? e.row.kind : 'ticket';

/** 칸 안 짧은 이름(PC) — 예매 줄은 "예매" 를 앞에 */
const markLabel = (e: MonthEntry) =>
  e.type === 'period' ? e.row.title : `예매 · ${e.row.title}`;

/** 칸 안 전시 개수 배지 — 그날 열려 있는 전시 수 (폰은 아이콘 없이 숫자만) */
const ExhibitBadge = ({ count }: { count: number }) => {
  const Icon = KIND_ICON.exhibition;
  return (
    <span
      className='tint-blue inline-flex items-center gap-0.5 self-start whitespace-nowrap rounded px-1 text-[10px] leading-4 text-text-strong md:text-[11px]'
      aria-label={`열린 전시 ${count}개`}
    >
      <Icon aria-hidden className='hidden size-3 shrink-0 md:block' />
      <span className='tabular-nums'>{count}</span>
    </span>
  );
};

type BookCalendarGridProps = {
  /** 칩으로 이미 거른 공개 항목 */
  events: BookEventRow[];
  reviews: EventReviews;
  month: string;
  today: string;
  /** 날짜를 고르기 전·되돌아올 때 쓰는 이름 — "12월 전체 일정" */
  allMonthLabel: string;
  /** 그 해 공휴일 표 — 서버가 API(실패 시 코드 날짜표)로 받아 넘긴다 */
  holidays: HolidayTable;
};

/**
 * 캘린더형 보기 — 서버가 받은 목록을 그대로 넘겨받아, 칸 계산과 "누른 날 펼치기"만 브라우저에서 한다
 * (12/5 HJ A안: 서재 독서 캘린더와 같은 반응).
 *
 * 왜 이 부분만 클라이언트인가: 데이터는 많아야 수백 줄이라 서버에서 한 번 받으면 끝이고,
 * 날짜를 누를 때마다 서버에 다시 묻는 건(주소 ?d=) 기다림만 늘린다. 누르는 반응만 작은 섬으로 둔다.
 * 날짜 계산은 서버와 같은 순수 함수(entities/book-calendar)를 쓰므로 목록 보기와 어긋나지 않는다.
 */
export const BookCalendarGrid = ({
  events,
  reviews,
  month,
  holidays,
  today,
  allMonthLabel,
}: BookCalendarGridProps) => {
  // 처음엔 아무 날도 고르지 않는다 — 패널이 그 달 전체 일정을 보여 준다(2026-12-05 HJ).
  // 달을 옮기면 옛 달의 선택은 무시(같은 컴포넌트라 state 가 남아 있어서).
  const [picked, setPicked] = useState<string | null>(null);
  const selected = picked?.startsWith(month) ? picked : null;
  const weeks = monthGrid(month);
  const [showAllOngoing, setShowAllOngoing] = useState(false);
  const panelRef = useRef<HTMLElement>(null);
  // PC 는 달력이 따라와서 긴 목록 중간에서도 날짜를 누른다 — 목록 처음이 지나갔으면 올려 준다(12/26 HJ)
  const pickDay = (day: string | null) => {
    setPicked(day);
    const panelTop = panelRef.current?.getBoundingClientRect().top;
    if (panelTop === undefined) return;
    const delta = panelScrollDelta(panelTop);
    if (delta) window.scrollBy(0, delta);
  };
  // 달 이동과 상관없이 "오늘 열려 있는" 전시 — 막대에서 빠진 전시를 한눈에 (12/9 HJ A+D안)
  const ongoing = ongoingExhibitions(events, today);
  const ongoingShown = showAllOngoing
    ? ongoing
    : ongoing.slice(0, ONGOING_PREVIEW);
  const ExhibitIcon = KIND_ICON.exhibition;
  const panelEntries = selected
    ? dayEntries(events, selected)
    : monthEntries(events, month);

  return (
    <>
      {ongoing.length > 0 && (
        <section
          aria-labelledby='ongoing-exhibitions'
          className='tint-blue mt-6 rounded-xl border border-line px-4 py-3'
        >
          <h2
            id='ongoing-exhibitions'
            className='flex items-center gap-1.5 text-sm font-bold text-text-strong'
          >
            <ExhibitIcon aria-hidden className='size-4' />
            지금 열리는 전시
            <span className='rounded-full bg-text-strong px-2 text-xs leading-5 text-card'>
              {ongoing.length}
            </span>
          </h2>
          <ul className='mt-1.5'>
            {ongoingShown.map(({ row, occurrence }) => (
              <li
                key={`${row.id}-${occurrence.start}`}
                className='flex items-baseline justify-between gap-3 py-1 text-sm'
              >
                <span className='min-w-0 truncate text-text-strong'>
                  {row.title}
                </span>
                <span className='shrink-0 text-xs tabular-nums text-text-subtle'>
                  ~{shortDate(occurrence.end)}
                </span>
              </li>
            ))}
          </ul>
          {ongoing.length > ONGOING_PREVIEW && (
            <button
              type='button'
              onClick={() => setShowAllOngoing((v) => !v)}
              aria-expanded={showAllOngoing}
              className='mt-1 text-xs text-text-subtle hover:text-text-strong'
            >
              {showAllOngoing
                ? '접기 ▴'
                : `+ ${ongoing.length - ONGOING_PREVIEW}개 더 보기 ▾`}
            </button>
          )}
        </section>
      )}
      <div className='mt-6 md:grid md:grid-cols-[minmax(0,1fr)_340px] md:items-start md:gap-6'>
        {/*
          PC: 달력·목록 둘 다 sticky — grid 높이는 긴 쪽에 맞춰지므로, 긴 쪽은 그냥 스크롤되고
          짧은 쪽만 따라온다. top 81px = 머리글 65 + 여백 16.
          화면이 달력보다 낮으면 top 을 줄여(음수 가능) 달력 아래 주까지 보인 뒤에 붙는다.
        */}
        <div
          className='min-w-0 md:sticky md:top-[var(--calendar-top)]'
          style={
            {
              '--calendar-top': `min(81px, calc(100dvh - ${WEEKDAY_ROW_PX + weeks.length * WEEK_ROW_PX + 16}px))`,
            } as CSSProperties
          }
        >
          <div className='grid grid-cols-7 text-center text-[11px] text-text-subtle'>
            {WEEKDAYS.map((w, i) => (
              <div key={w} className={cn('py-1', i === 0 && RED_DAY_TEXT)}>
                {w}
              </div>
            ))}
          </div>
          <div className='border-l border-t border-line'>
            {weeks.map((week, w) => {
              const bars = weekBars(events, week);
              // 줄이 모자라 못 그린 막대 수 — 칸마다
              const hidden = week.map(
                (_, col) =>
                  bars.filter(
                    (b) =>
                      b.lane >= MAX_LANES &&
                      b.startCol <= col &&
                      b.endCol >= col
                  ).length
              );
              return (
                <div
                  key={week.find(Boolean) ?? w}
                  className='relative grid grid-cols-7'
                >
                  {week.map((day, col) => {
                    if (!day)
                      return (
                        <div
                          key={`blank-${w}-${col}`}
                          className='border-b border-r border-line'
                        />
                      );
                    const count = dayEntries(events, day).length;
                    const openCount = exhibitionOpenCount(events, day);
                    const isSelected = day === selected;
                    const isToday = day === today;
                    // 공휴일은 코드 날짜표에서 자동으로(12/23 HJ A안) — 일정 목록엔 섞지 않는다
                    const holiday = holidayName(day, holidays);
                    return (
                      <button
                        key={day}
                        type='button'
                        onClick={() => pickDay(isSelected ? null : day)}
                        aria-pressed={isSelected}
                        aria-label={`${shortDate(day)}${holiday ? ` ${holiday}` : ''}${count ? `, 일정 ${count}개` : ''}`}
                        className={cn(
                          'flex min-h-[72px] flex-col items-start justify-between border-b border-r border-line p-1 text-left md:min-h-[128px]',
                          isSelected
                            ? 'tint-blue ring-2 ring-inset ring-text-strong'
                            : 'hover:bg-muted'
                        )}
                      >
                        <span className='flex max-w-full min-w-0 items-center gap-1'>
                          <span
                            className={cn(
                              'inline-flex size-6 shrink-0 items-center justify-center rounded-full text-xs',
                              // 선택한 날=남색 채운 원, 오늘=테두리만 원 — 둘이 겹치지 않게 구분
                              isSelected
                                ? 'bg-text-strong font-bold text-card'
                                : isToday
                                  ? 'border border-text-strong font-bold text-text-strong'
                                  : 'text-text-strong',
                              // 일요일·공휴일 = 빨간 숫자
                              isRedDay(day, holidays) &&
                                !isToday &&
                                !isSelected &&
                                RED_DAY_TEXT
                            )}
                          >
                            {Number(day.slice(8, 10))}
                          </span>
                          {/* 공휴일 이름은 PC만 — 폰 칸(72px)은 좁아서 빨간 숫자만(12/23 HJ) */}
                          {holiday && (
                            <span
                              className={cn(
                                'hidden truncate text-[11px] md:inline',
                                RED_DAY_TEXT
                              )}
                            >
                              {holiday}
                            </span>
                          )}
                        </span>
                        <span className='flex w-full flex-col gap-0.5'>
                          {hidden[col] > 0 && (
                            <span className='hidden px-1 text-[11px] text-text-subtle md:block'>
                              +{hidden[col]}
                            </span>
                          )}
                          {/* 전시는 막대 대신 열려 있는 날마다 개수 배지 (12/9 HJ A안) */}
                          {openCount > 0 && <ExhibitBadge count={openCount} />}
                        </span>
                      </button>
                    );
                  })}
                  {/*
                이어지는 막대 — 칸 위에 겹쳐 그리고(pointer-events-none) 누르는 건 아래 칸 버튼이 받는다.
                grid-column 으로 시작~끝 칸을 한 막대로 잇는다. 글자는 토막 첫 칸에만(주가 바뀌면 다시).
              */}
                  <div
                    aria-hidden
                    className='pointer-events-none absolute inset-x-0 top-8 grid auto-rows-[5px] grid-cols-7 gap-y-[3px] md:auto-rows-[20px] md:gap-y-0.5'
                  >
                    {bars
                      .filter((b) => b.lane < MAX_LANES)
                      .map((b) => (
                        <span
                          key={`${b.entry.type}-${b.entry.row.id}`}
                          style={{
                            gridColumn: `${b.startCol + 1} / ${b.endCol + 2}`,
                            gridRow: b.lane + 1,
                          }}
                          className={cn(
                            'min-w-0 overflow-hidden',
                            BAR_CLASS[markKind(b.entry)],
                            !b.continuesLeft && 'ml-1 rounded-l',
                            !b.continuesRight && 'mr-1 rounded-r'
                          )}
                        >
                          <span className='hidden items-center gap-1 px-1.5 text-[11px] font-medium leading-5 md:flex'>
                            {/* 종류 아이콘 — 막대가 주마다 끊겨도 어떤 종류인지 보이게(12/5 HJ) */}
                            {(() => {
                              const Icon = KIND_ICON[markKind(b.entry)];
                              return (
                                <Icon aria-hidden className='size-3 shrink-0' />
                              );
                            })()}
                            <span className='truncate'>
                              {markLabel(b.entry)}
                            </span>
                          </span>
                        </span>
                      ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <section
          ref={panelRef}
          aria-live='polite'
          className='mt-4 overflow-hidden rounded-xl border border-line md:sticky md:top-[81px] md:mt-0'
        >
          <div className='bg-text-strong px-4 py-3 text-card'>
            {selected ? (
              <>
                <h2 className='text-base font-bold'>
                  {shortDate(selected)}{' '}
                  <span className='text-xs font-normal opacity-80'>
                    {WEEKDAYS[new Date(`${selected}T00:00:00Z`).getUTCDay()]}
                    요일 ·{' '}
                    {holidayName(selected, holidays)
                      ? `${holidayName(selected, holidays)} · `
                      : ''}
                    선택한 날
                  </span>
                </h2>
                <button
                  type='button'
                  onClick={() => setPicked(null)}
                  className='mt-1 text-xs opacity-80 underline-offset-2 hover:underline'
                >
                  ← {allMonthLabel} 보기
                </button>
              </>
            ) : (
              <h2 className='text-base font-bold'>
                {allMonthLabel}{' '}
                <span className='text-xs font-normal opacity-80'>
                  {panelEntries.length}개
                </span>
              </h2>
            )}
          </div>
          {panelEntries.length === 0 ? (
            <p className='p-4 text-sm text-text-subtle'>
              {selected
                ? `${shortDate(selected)}엔 모아 둔 일정이 없어요.`
                : '이 달엔 아직 모아 둔 일정이 없어요.'}
            </p>
          ) : (
            <ul>
              {panelEntries.map((e) => (
                <EntryRow
                  key={`${e.type}-${e.row.id}-${e.date}`}
                  entry={e}
                  review={reviews[e.row.id]}
                  today={today}
                  variant='panel'
                />
              ))}
            </ul>
          )}
        </section>
      </div>
    </>
  );
};

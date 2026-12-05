'use client';

import { useState } from 'react';

import { cn } from '@/shared/lib/utils';

import {
  type BookEventRow,
  dayEntries,
  type MonthEntry,
  monthGrid,
  shortDate,
} from '@/entities/book-calendar';

import { EntryRow, WEEKDAYS } from './BookEventRows';

/** 칸 표시 색 — 행사·예매는 주황, 전시는 파랑, 기념일은 남색(목록의 꼬리표와 같은 계열) */
const DOT_CLASS = {
  ticket: 'bg-[#e08a1e]',
  event: 'bg-[#e08a1e]',
  exhibition: 'bg-[#2d78db]',
  day: 'bg-[#5b6b85]',
} as const;

const markKind = (e: MonthEntry) =>
  e.type === 'period' ? e.row.kind : 'ticket';

/** 칸 안 짧은 이름(PC) — 예매 줄은 "예매" 를 앞에 */
const markLabel = (e: MonthEntry) =>
  e.type === 'period' ? e.row.title : `예매 · ${e.row.title}`;

type BookCalendarGridProps = {
  /** 칩으로 이미 거른 공개 항목 */
  events: BookEventRow[];
  month: string;
  today: string;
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
  month,
  today,
}: BookCalendarGridProps) => {
  const isThisMonth = today.startsWith(month);
  const [selected, setSelected] = useState<string | null>(
    isThisMonth ? today : null
  );
  const weeks = monthGrid(month);
  const selectedEntries = selected ? dayEntries(events, selected) : [];

  return (
    <div className='mt-6'>
      <div className='grid grid-cols-7 text-center text-[11px] text-text-subtle'>
        {WEEKDAYS.map((w, i) => (
          <div key={w} className={cn('py-1', i === 0 && 'text-[#d9534f]')}>
            {w}
          </div>
        ))}
      </div>
      <div className='grid grid-cols-7 border-l border-t border-line'>
        {weeks.flat().map((day, i) => {
          if (!day)
            return (
              <div
                key={`blank-${i}`}
                className='border-b border-r border-line'
              />
            );
          const entries = dayEntries(events, day);
          const isSelected = day === selected;
          const isToday = day === today;
          return (
            <button
              key={day}
              type='button'
              onClick={() => setSelected(isSelected ? null : day)}
              aria-pressed={isSelected}
              aria-label={`${shortDate(day)}${entries.length ? `, 일정 ${entries.length}개` : ''}`}
              className={cn(
                'flex min-h-[52px] flex-col items-stretch gap-0.5 border-b border-r border-line p-1 text-left md:min-h-[84px] lg:min-h-[108px]',
                isSelected ? 'tint-blue' : 'hover:bg-muted'
              )}
            >
              <span
                className={cn(
                  'inline-flex size-6 items-center justify-center self-start rounded-full text-xs',
                  isToday
                    ? 'bg-text-strong font-bold text-card'
                    : 'text-text-strong',
                  i % 7 === 0 && !isToday && 'text-[#d9534f]'
                )}
              >
                {Number(day.slice(8, 10))}
              </span>
              {/* 폰: 색 점만 */}
              {entries.length > 0 && (
                <span
                  className='flex flex-wrap gap-0.5 px-0.5 md:hidden'
                  aria-hidden
                >
                  {entries.slice(0, 3).map((e) => (
                    <span
                      key={`${e.type}-${e.row.id}`}
                      className={cn(
                        'size-1.5 rounded-full',
                        DOT_CLASS[markKind(e)]
                      )}
                    />
                  ))}
                </span>
              )}
              {/* PC: 짧은 이름 두 개 + 나머지 수 */}
              <span className='hidden flex-col gap-0.5 md:flex' aria-hidden>
                {entries.slice(0, 2).map((e) => (
                  <span
                    key={`${e.type}-${e.row.id}`}
                    className='flex min-w-0 items-center gap-1 text-[11px] leading-4 text-text-strong'
                  >
                    <span
                      className={cn(
                        'size-1.5 shrink-0 rounded-full',
                        DOT_CLASS[markKind(e)]
                      )}
                    />
                    <span className='truncate'>{markLabel(e)}</span>
                  </span>
                ))}
                {entries.length > 2 && (
                  <span className='text-[11px] text-text-subtle'>
                    +{entries.length - 2}
                  </span>
                )}
              </span>
            </button>
          );
        })}
      </div>

      <section aria-live='polite' className='mt-4'>
        {selected === null ? (
          <p className='text-sm text-text-subtle'>
            날짜를 누르면 그날 일정이 여기에 나와요.
          </p>
        ) : selectedEntries.length === 0 ? (
          <p className='text-sm text-text-subtle'>
            {shortDate(selected)}엔 모아 둔 일정이 없어요.
          </p>
        ) : (
          <>
            <h2 className='text-sm font-semibold text-text-strong'>
              {shortDate(selected)} 일정
            </h2>
            <ul className='mt-1 border-b border-line'>
              {selectedEntries.map((e) => (
                <EntryRow
                  key={`${e.type}-${e.row.id}`}
                  entry={e}
                  today={today}
                />
              ))}
            </ul>
          </>
        )}
      </section>
    </div>
  );
};

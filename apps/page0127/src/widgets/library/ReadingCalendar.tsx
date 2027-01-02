'use client';

import { type ReactNode, Suspense, use, useReducer, useState } from 'react';

import Link from 'next/link';

import { BookCover, Button, Dialog, DialogTrigger } from '@repo/ui';
import {
  Bookmark,
  BookOpen,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  X,
} from 'lucide-react';

import {
  buildCalendarMonth,
  dedupeReadings,
  getCompletedYear,
  getInitialCalendarMonth,
  toCoverSource,
} from '@/entities/book';
import {
  buildSpecialDraws,
  formatSentenceSource,
  specialDrawTitle,
} from '@/entities/daily-sentence';

import { SentenceDayIcon } from '@/features/daily-sentence';
import { CHART_COLORS } from '@/features/stats/model/balanceCopy';

import { RecordBooks, RecordDialogContent } from './RecordBooks';

import type { Book, CalendarDay } from '@/entities/book';
import type { DailySentence, SpecialDrawKind } from '@/entities/daily-sentence';
import type { SentenceMonthCounts } from '@/entities/quote';

type ReadingCalendarProps = {
  /** 방문자에게는 비공개 완독을 가린 책으로 전달한다. */
  books: Book[];
  annualBookCount?: number;
  pagesByMonth?: Record<string, number>;
  year: number;
  /** 한국 시간 기준 오늘 'YYYY-MM-DD' */
  today: string;
  isOwner: boolean;
  bookHref: (book: Book) => string;
  /** 처음 보여줄 달 */
  initialMonth?: number;
  /**
   * 지금 보는 연·월 — 부모가 들고 있을 때만 넘긴다(제어 컴포넌트).
   * 서재에서는 캘린더 밖의 월별 완독 막대(MonthlyReadingCard)도 이 달을 바꾸므로
   * 상태를 둘의 부모(ReadingRecord)로 끌어올렸다. 안 넘기면 캘린더가 스스로 들고 있다.
   */
  view?: CalendarView;
  onViewChange?: (view: CalendarView) => void;
  /**
   * 오늘의 문장을 펼친 날 — 주인에게만 넘어온다(나만 보기).
   * 완독 집계(completions)와는 다른 배열이라 권수·쪽수에 섞이지 않는다.
   */
  sentenceDraws?: DailySentence[];
  savedCounts?: Record<string, number>;
  notesPath?: string;
  /**
   * 오늘 칸을 골랐을 때 패널에 그릴 것 — 주인 서재가 "오늘의 문장" 펼치기 카드를 넣는다.
   * 펼치기·애니메이션·서버 액션은 그 카드(features/daily-sentence)가 맡는다.
   */
  todaySlot?: ReactNode;
  /** 패널 맨 아래 — 주인 서재의 내가 모은 문장 한 줄 */
  footerSlot?: ReactNode;
  /**
   * 달력 아래 "N월 N권 완독" 줄 오른쪽 — 주인 서재의 문장 서랍·주간 회상 바로가기.
   * 패널 맨 아래 작은 회색 링크로는 잘 안 보여서 달력 바로 아래로 옮겼다(HJ, 2026-11-26)
   */
  summaryLinks?: ReactNode;
  /**
   * 방문자에게만 — 달마다 저장한 문장 수와 오늘의 문장 뽑기 횟수.
   * 문장 글은 나만 보기라 개수만 서버에서 접어 넘긴다(HJ, 2026-11-24)
   */
  sentenceMonthCounts?: Promise<SentenceMonthCounts>;
};

export type CalendarView = { year: number; month: number };
type MonthAction =
  { type: 'PREV' } | { type: 'NEXT' } | { type: 'GO'; month: number };

// 12월→1월 경계에서 연·월이 따로 바뀌면 한 번 '2026년 13월' 같은 상태를 거친다 → 한 액션으로 같이 바꾼다
const monthReducer = (
  state: CalendarView,
  action: MonthAction
): CalendarView => {
  switch (action.type) {
    case 'PREV':
      return state.month === 1
        ? { year: state.year - 1, month: 12 }
        : { ...state, month: state.month - 1 };
    case 'NEXT':
      return state.month === 12
        ? { year: state.year + 1, month: 1 }
        : { ...state, month: state.month + 1 };
    case 'GO':
      return { ...state, month: action.month };
  }
};

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];
/** 표지 겹쳐 쌓기 — 이보다 많으면 +N */
const MAX_COVERS = 1;
const PREVIEW_LIMIT = 4;

/**
 * ⑥ 독서 달력 — 이미 받은 책 목록으로 그린다(네트워크 요청 없음).
 *
 * 예전 달력은 월을 넘길 때마다 API 를 불렀는데, 응답에 없는 `success` 필드를 검사해
 * 항상 에러로 떨어졌다 → 첫 달 말고는 늘 0권이었다. 지금은 계산이 전부 buildCalendarMonth 안에 있다.
 * 연도 탭이 바뀌면 부모가 key 를 바꿔 이 컴포넌트를 새로 만든다(초기 달 다시 계산).
 */
export const ReadingCalendar = ({
  books,
  annualBookCount,
  pagesByMonth,
  year,
  today,
  isOwner,
  bookHref,
  initialMonth,
  view: controlledView,
  onViewChange,
  sentenceDraws = [],
  savedCounts = {},
  notesPath,
  todaySlot,
  footerSlot,
  summaryLinks,
  sentenceMonthCounts,
}: ReadingCalendarProps) => {
  const [ownView, ownDispatch] = useReducer(monthReducer, {
    year,
    month: initialMonth ?? getInitialCalendarMonth(books, year, today),
  });
  // 부모가 view 를 주면 그 값을 그리고, 바뀐 값은 onViewChange 로 올려 보낸다.
  // 같은 reducer 를 거치므로 12월→1월 경계 규칙은 어느 쪽이든 같다
  const view = controlledView ?? ownView;
  const dispatch = (action: MonthAction) => {
    if (controlledView && onViewChange) {
      onViewChange(monthReducer(controlledView, action));
    } else {
      ownDispatch(action);
    }
  };
  // 오늘 표시는 선택과 독립적이다. 날짜를 누르기 전에는 PC만 월 요약을 보여 준다.
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const month = buildCalendarMonth(books, view.year, view.month);
  const days = month.weeks.flat().filter((d): d is CalendarDay => !!d);
  const selected = days.find((d) => d.date === selectedDate) ?? null;
  // 월별 차트 등 외부에서 달을 바꿔도 이전 달의 선택을 남기지 않는다.
  if (selectedDate && !selected) setSelectedDate(null);
  const monthKey = `${view.year}-${String(view.month).padStart(2, '0')}`;
  // 날짜 → 그날 펼친 문장. 하루 한 줄이라 Map 하나로 찾는다
  const sentenceByDate = new Map(
    sentenceDraws.map((sentence) => [sentence.draw_date, sentence])
  );
  // 특별한 날(크리스마스·그해 1월 첫 뽑기)엔 당근 대신 테마 아이콘 — 받은 기록 전체에서 계산한다(쿼리 X)
  const specialDraws = buildSpecialDraws(sentenceDraws);
  const selectedSentence = selected
    ? sentenceByDate.get(selected.date)
    : undefined;
  const { summary } = month;
  // 달력은 재독을 포함해 완독한 날짜별로 센다. 같은 날 안에서는 원래 순서를 유지한다.
  const monthBooks = days
    .slice()
    .reverse()
    .flatMap((day) => day.completions.map(({ book }) => book));
  const monthTitle = `${view.year}년 ${view.month}월`;
  const pages = pagesByMonth?.[monthKey] ?? summary.pages;
  const yearBooks = books.filter(
    (b) => b.status === 'completed' && getCompletedYear(b) === view.year
  );
  const repeats =
    yearBooks.length > (annualBookCount ?? dedupeReadings(yearBooks).length);
  const unit = repeats ? '회' : '권';
  const savedMonth = isOwner
    ? Object.entries(savedCounts).reduce(
        (total, [date, n]) => total + (date.startsWith(monthKey) ? n : 0),
        0
      )
    : 0;
  const latest = isOwner
    ? sentenceDraws
        .filter((d) => d.draw_date.startsWith(monthKey))
        .sort((a, b) => b.draw_date.localeCompare(a.draw_date))[0]
    : undefined;
  const [choosing, setChoosing] = useState(false);
  const period = selected?.date ?? monthKey;
  const saved = selected ? savedCounts[period] : savedMonth;
  const dailyHref =
    notesPath && isOwner
      ? notesPath + '&tab=daily&date=' + period + '#library-tabs'
      : undefined;
  return (
    <section
      id='reading-calendar'
      className='scroll-mt-32 rounded-2xl border border-line-soft bg-card p-4 sm:p-5'
    >
      <div className='mb-4 flex flex-wrap items-center justify-between gap-2'>
        <h2 className='text-base font-bold text-text-strong'>독서 캘린더</h2>
        <div className='flex flex-wrap gap-3 text-xs text-text-subtle'>
          {savedMonth > 0 && (
            <span className='inline-flex items-center gap-1.5'>
              <i className='size-1.5 rounded-full bg-primary' />
              모은 문장
            </span>
          )}
          {latest && (
            <span className='inline-flex items-center gap-1'>
              <SentenceDayIcon
                kind={specialDraws.get(latest.draw_date)}
                className='size-4'
              />
              오늘의 문장
            </span>
          )}
        </div>
      </div>
      <div className='grid grid-cols-1 gap-5 min-[761px]:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]'>
        <div className='flex min-w-0 flex-col'>
          <div className='flex items-center justify-center gap-2'>
            <Button
              variant='ghost'
              size='icon-sm'
              onClick={() => dispatch({ type: 'PREV' })}
              aria-label='이전 달'
            >
              <ChevronLeft className='size-4' />
            </Button>
            <label className='relative hidden items-center min-[761px]:inline-flex'>
              <select
                aria-label='월 선택'
                className='h-10 cursor-pointer appearance-none rounded-lg bg-transparent pr-7 pl-3 font-bold text-text-strong hover:bg-muted focus-visible:outline-primary'
                value={view.month}
                onChange={(e) =>
                  dispatch({ type: 'GO', month: Number(e.target.value) })
                }
              >
                {Array.from({ length: 12 }, (_, i) => (
                  <option key={i} value={i + 1}>
                    {view.year}년 {i + 1}월
                  </option>
                ))}
              </select>
              <ChevronDown
                aria-hidden
                size={16}
                className='pointer-events-none absolute right-1'
              />
            </label>
            <Dialog open={choosing} onOpenChange={setChoosing}>
              <DialogTrigger asChild>
                <button
                  type='button'
                  aria-label={monthTitle + ' 달 선택'}
                  className='inline-flex min-h-10 items-center gap-1.5 rounded-lg px-2 font-bold text-text-strong hover:bg-muted min-[761px]:hidden'
                >
                  {monthTitle}
                  <ChevronDown size={16} aria-hidden />
                </button>
              </DialogTrigger>
              <RecordDialogContent title={view.year + '년 월 선택'}>
                <div className='grid grid-cols-3 gap-2 py-3 sm:grid-cols-4'>
                  {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                    <button
                      key={m}
                      type='button'
                      aria-pressed={view.month === m}
                      aria-label={
                        m +
                        '월' +
                        (month.activeMonths.includes(m) ? ', 완독 있음' : '')
                      }
                      className='min-h-11 rounded-xl bg-muted font-semibold hover:bg-accent aria-pressed:bg-primary aria-pressed:text-primary-foreground'
                      onClick={() => {
                        dispatch({ type: 'GO', month: m });
                        setChoosing(false);
                      }}
                    >
                      {m}월
                    </button>
                  ))}
                </div>
              </RecordDialogContent>
            </Dialog>
            <Button
              variant='ghost'
              size='icon-sm'
              onClick={() => dispatch({ type: 'NEXT' })}
              aria-label='다음 달'
            >
              <ChevronRight className='size-4' />
            </Button>
          </div>
          {/* 날짜 숫자가 칸 왼쪽 위에 있으므로 요일도 왼쪽에 맞춘다 (가운데면 열이 어긋나 보인다) */}
          <div className='mt-3 grid grid-cols-7 px-1 text-left text-xs text-text-subtle'>
            {WEEKDAYS.map((d, i) => (
              <div
                key={d}
                className={
                  i === 0 ? 'text-rank-up' : i === 6 ? 'text-primary' : ''
                }
              >
                {d}
              </div>
            ))}
          </div>

          <div className='mt-1 grid grid-cols-7'>
            {month.weeks.flat().map((day, index) => {
              if (!day) {
                return (
                  <div
                    key={`empty-${index}`}
                    className='h-14 border-t border-line-soft sm:h-16 lg:h-20'
                  />
                );
              }
              const count = day.completions.length;
              const covers = [
                ...day.completions.map(({ book, colorIndex }) => ({
                  book,
                  outline:
                    colorIndex !== null
                      ? `1.5px solid ${CHART_COLORS[colorIndex]}`
                      : undefined,
                })),
              ];
              const daySaved = isOwner ? (savedCounts[day.date] ?? 0) : 0;
              const sentence = sentenceByDate.get(day.date);
              const specialDraw = specialDraws.get(day.date);
              const label = [
                daySaved > 0 && `모은 문장 ${daySaved}개`,
                count > 0 && `${count}${unit} 완독`,
                sentence && specialDrawTitle(specialDraw, day.date),
              ]
                .filter(Boolean)
                .join(', ');
              const isToday = day.date === today;
              const isSelected = day.date === selected?.date;
              return (
                <button
                  key={day.date}
                  type='button'
                  // 책이 없어도 문장을 펼친 날·오늘(펼치기 자리)은 누를 수 있다 — 펼치기는 주인 것이라
                  // 방문자에게 빈 오늘 칸은 눌러도 "기록 없음"뿐이다
                  disabled={
                    covers.length === 0 &&
                    !daySaved &&
                    !sentence &&
                    !(isToday && isOwner)
                  }
                  // 고른 날을 다시 누르면 선택을 풀고 "이 달 한눈에"로 돌아간다
                  onClick={() => setSelectedDate(isSelected ? null : day.date)}
                  aria-pressed={isSelected}
                  // 오늘은 '선택'과 다른 상태 — 스크린리더엔 aria-current로, 눈엔 날짜 숫자 파란 원으로 알린다
                  aria-current={isToday ? 'date' : undefined}
                  aria-label={`${view.month}월 ${day.day} 일${isToday ? ', 오늘' : ''}${label ? `, ${label}` : ''}`}
                  className={`relative flex h-14 flex-col items-start justify-start border-t border-line-soft px-1 pt-0.5 text-left text-xs text-text-subtle enabled:hover:bg-sunken sm:h-16 lg:h-20 ${
                    // 고른 날 — 오늘 파란 원·기간 막대와 겹치지 않게 테두리 없이 옅은 tint 면만
                    isSelected ? 'tint-blue z-10 rounded-md' : ''
                  }`}
                >
                  <span
                    className={
                      isToday
                        ? 'inline-flex size-5 items-center justify-center rounded-full bg-primary font-medium text-primary-foreground'
                        : ''
                    }
                  >
                    {day.day}
                  </span>

                  {daySaved > 0 && (
                    <span
                      aria-hidden
                      className='absolute right-1 top-1.5 size-1.5 rounded-full bg-primary'
                    />
                  )}
                  {/* 오늘의 문장을 뽑은 날 — 날짜 바로 옆에 당근 윗부분이 쏙(HJ, 2026-11-26 — 민트 책갈피 대신).
                      칸 오른쪽 끝에 두면 다음 날 숫자 옆처럼 읽혀서 날짜 쪽에 붙였다. 폰은 칸이 좁아 숫자 아래 */}
                  {sentence && (
                    <SentenceDayIcon
                      kind={specialDraw}
                      className='absolute left-0 bottom-1 z-10 h-3 w-3 rounded-sm bg-card sm:bottom-auto sm:left-6 sm:top-1 sm:h-3.5 sm:w-4 lg:w-5'
                    />
                  )}

                  {/* 기간 막대 — 시작일을 적은 책만. 줄마다 3px */}
                  {day.ranges.map((range) => (
                    <span
                      key={range.book.id}
                      aria-hidden
                      className={`absolute ${range.isStart ? 'left-1 rounded-l-full' : 'left-0'} ${
                        range.isEnd ? 'right-1 rounded-r-full' : 'right-0'
                      } ${range.book.is_public ? '' : 'opacity-50'}`}
                      style={{
                        height: 3,
                        bottom: 3 + range.lane * 5,
                        backgroundColor: CHART_COLORS[range.colorIndex],
                      }}
                    />
                  ))}
                  {day.overflow > 0 && (
                    <span className='absolute bottom-4 left-1 text-xs text-text-subtle'>
                      +{day.overflow}
                    </span>
                  )}

                  {/* 완독 표지 — 같은 날 여러 권이면 겹쳐 쌓고 +N.
                      모바일(칸 높이 56px)은 20×30 — 26×38 이면 표지 윗변이 날짜 숫자 줄까지 올라와
                      좁은 폰에서 숫자를 덮었다(2026-11-24 모바일 점검) */}
                  {covers.length > 0 && (
                    <span
                      aria-hidden
                      className='absolute bottom-1.5 right-0.5 flex sm:right-1'
                    >
                      {covers
                        .slice(0, MAX_COVERS)
                        .map(({ book, outline }, i) => (
                          <span
                            key={book.id}
                            className={`relative block h-[28px] w-[18px] sm:h-[38px] sm:w-[26px] lg:h-[50px] lg:w-[34px] ${i > 0 ? '-ml-3 sm:-ml-4 lg:-ml-5' : ''} ${
                              book.is_public ? '' : 'opacity-50'
                            }`}
                            style={{ outline }}
                          >
                            {book.cover_image && !book.is_masked ? (
                              <BookCover
                                {...toCoverSource(book)}
                                title={book.title}
                                decorative
                                size='fill'
                                sizes='34px'
                                // 작은 칸에 겹쳐 쌓는 표지 — 칸 모양이 그림이라 꽉 채운다
                                fit='cover'
                              />
                            ) : (
                              <span className='grid h-full place-items-center rounded-sm bg-blue-100 text-blue-800'>
                                <BookOpen aria-hidden className='w-3/4' />
                              </span>
                            )}
                          </span>
                        ))}
                      {covers.length > MAX_COVERS && (
                        <span className='ml-0.5 self-end text-xs font-medium text-text-body'>
                          +{covers.length - MAX_COVERS}
                        </span>
                      )}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* 넓은 화면에서는 오른쪽 패널 맨 아래 줄과 같은 높이에 오도록 바닥에 붙이고 패널 안쪽 여백(p-4)만큼 띄운다 */}
          <div className='mt-3 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 lg:mt-auto lg:pb-4 lg:pt-3'>
            <p className='text-xs text-text-subtle'>
              {view.month}월{' '}
              <b className='text-text-strong'>
                {summary.count}
                {unit}
              </b>{' '}
              완독
              {pages > 0 && ` · ${pages.toLocaleString()}쪽`}
              {isOwner &&
                summary.privateCount > 0 &&
                ` · 그중 나만 보기 ${summary.privateCount}${unit}`}
            </p>
            {monthBooks.length > PREVIEW_LIMIT && (
              <div className='min-[761px]:hidden'>
                <AllCompletions
                  period={monthTitle}
                  unit={unit}
                  books={monthBooks}
                  bookHref={bookHref}
                />
              </div>
            )}
            {summaryLinks}
            {!isOwner && sentenceMonthCounts && (
              <Suspense fallback={null}>
                <MonthSentenceFooter
                  counts={sentenceMonthCounts}
                  monthKey={monthKey}
                  month={view.month}
                />
              </Suspense>
            )}
          </div>
        </div>

        <DayPanel
          noteLinks={
            notesPath &&
            isOwner &&
            (saved > 0 || selectedSentence) && (
              <div className='flex flex-wrap gap-2 text-xs font-semibold text-primary'>
                {saved > 0 && (
                  <Link
                    className='inline-flex min-h-9 items-center gap-1 rounded-lg bg-card px-2'
                    href={notesPath + '&date=' + period + '#library-tabs'}
                  >
                    <Bookmark size={14} aria-hidden />
                    모은 문장 {saved}개<ChevronRight size={14} aria-hidden />
                  </Link>
                )}
                {selectedSentence && dailyHref && (
                  <Link
                    className='inline-flex min-h-9 items-center gap-1 rounded-lg bg-card px-2'
                    href={dailyHref}
                  >
                    <SentenceDayIcon
                      kind={specialDraws.get(selectedSentence.draw_date)}
                      className='size-4'
                    />
                    오늘의 문장 기록
                    <ChevronRight size={14} aria-hidden />
                  </Link>
                )}
              </div>
            )
          }
          unit={unit}
          dailyHref={dailyHref}
          close={() => setSelectedDate(null)}
          latest={latest}
          day={selected}
          month={view.month}
          monthBooks={monthBooks}
          monthTitle={monthTitle}
          today={today}
          sentence={selectedSentence}
          sentenceKind={selected ? specialDraws.get(selected.date) : undefined}
          todaySlot={todaySlot}
          footerSlot={
            footerSlot ? (
              <div className='mt-auto border-t border-line-soft pt-3'>
                {footerSlot}
              </div>
            ) : null
          }
          bookHref={bookHref}
          isOwner={isOwner}
        />
      </div>
      {repeats && (
        <p className='mt-4 text-xs leading-relaxed text-text-subtle'>
          달력에는 완독한 날을 모두 남겨요. 월별 그래프는 같은 책을 그해
          마지막으로 읽은 달에 한 번만 세요.
        </p>
      )}
    </section>
  );
};

const MonthSentenceFooter = ({
  counts,
  monthKey,
  month,
}: {
  counts: Promise<SentenceMonthCounts>;
  monthKey: string;
  month: number;
}) => {
  const count = use(counts)[monthKey];
  if (!count) return null;
  return (
    <p className='flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-text-subtle'>
      <span>
        {month}월에 저장한 문장 <b>{count.saved}개</b>
      </span>
      <span>
        오늘의 문장 뽑기 <b>{count.drawn}회</b>
      </span>
    </p>
  );
};

type DayPanelProps = {
  unit: string;
  dailyHref?: string;
  noteLinks?: ReactNode;
  close: () => void;
  latest?: DailySentence;
  day: CalendarDay | null;
  month: number;
  /** 날짜를 안 골랐을 때 "이 달 요약"을 그릴 그 달의 날들 */
  monthBooks: Book[];
  monthTitle: string;
  today: string;
  sentence: DailySentence | undefined;
  /** 그날이 특별한 날이면 문장 칸 제목·아이콘이 바뀐다 */
  sentenceKind?: SpecialDrawKind;
  todaySlot?: ReactNode;
  footerSlot?: ReactNode;
  bookHref: (book: Book) => string;
  isOwner: boolean;
};

/* 날짜를 선택하면 PC는 월 요약 자리에, 모바일은 달력 아래에 상세를 표시한다. */
const DayPanel = ({
  noteLinks,
  unit,
  dailyHref,
  close,
  latest,
  day,
  month,
  monthBooks,
  monthTitle,
  today,
  sentence,
  sentenceKind,
  todaySlot,
  footerSlot,
  bookHref,
  isOwner,
}: DayPanelProps) => {
  const isToday = day?.date === today;
  const hasBooks = !!day && day.completions.length > 0;
  const dayPages =
    day && !day.completions.some(({ book }) => book.is_masked)
      ? day.completions.reduce(
          (sum, { book }) => sum + (book.page_count ?? 0),
          0
        )
      : 0;
  const showTodaySlot = isToday && !!todaySlot;

  return (
    <aside
      aria-live='polite'
      className={`min-w-0 flex-col gap-4 rounded-xl bg-sunken p-4 ${day ? 'flex self-start' : 'hidden min-[761px]:flex'}`}
    >
      <div className='flex items-center justify-between'>
        <h3 className='text-sm font-bold text-text-strong'>
          {day
            ? `${month}월 ${day.day}일${isToday ? ' · 오늘' : ''}`
            : `${month}월 한눈에`}
        </h3>
        {day && (
          <button
            aria-label='날짜 상세 닫기'
            onClick={close}
            className='rounded-lg p-2 hover:bg-card'
          >
            <X size={16} />
          </button>
        )}
      </div>
      {day && hasBooks && (
        <p className='-mt-2 text-xs font-semibold text-text-body'>
          완독 {day.completions.length}
          {unit}
          {dayPages > 0 && ' · ' + dayPages.toLocaleString() + '쪽'}
        </p>
      )}
      {noteLinks}
      {!day && latest && (
        <div className='relative border-b border-line-soft pb-4'>
          <p className='mb-2 text-xs text-text-subtle'>
            {dailyHref ? (
              <Link
                href={dailyHref}
                className='inline-flex items-center gap-1 font-semibold text-primary after:absolute after:inset-0'
              >
                {Number(latest.draw_date.slice(-2))}일 · 오늘의 문장{' '}
                <ChevronRight size={14} />
              </Link>
            ) : (
              '오늘의 문장'
            )}
          </p>
          <blockquote className='line-clamp-4 text-sm leading-relaxed'>
            {latest.text}
          </blockquote>
          <p className='mt-1 text-xs text-text-subtle'>
            {latest.book_title}
            {latest.page ? ' · ' + latest.page + '쪽' : ''}
          </p>
        </div>
      )}

      {!day && (
        <MonthOverview
          books={monthBooks}
          unit={unit}
          period={monthTitle}
          bookHref={bookHref}
          isOwner={isOwner}
        />
      )}

      {showTodaySlot && todaySlot}

      {/* 지난날(또는 오늘인데 펼치기 카드가 없을 때) 펼친 문장 */}
      {!showTodaySlot && sentence && (
        <div>
          <p className='flex items-center gap-1 text-xs font-medium text-text-subtle'>
            {sentenceKind && (
              <SentenceDayIcon kind={sentenceKind} className='h-3 w-4' />
            )}
            {specialDrawTitle(sentenceKind, sentence.draw_date)}
          </p>
          <div className='mt-2 flex gap-3'>
            {sentence.cover_image && (
              <BookCover
                src={sentence.cover_image}
                title={sentence.book_title}
                size='xs'
                small
                decorative
              />
            )}
            <div className='min-w-0'>
              <blockquote className='whitespace-pre-wrap break-keep text-sm font-medium leading-relaxed text-text-strong'>
                {sentence.text}
              </blockquote>
              <p className='mt-1 text-xs text-text-subtle'>
                {formatSentenceSource(sentence)}
              </p>
            </div>
          </div>
        </div>
      )}

      {day && day.completions.length > 0 && (
        <CompletionPreview
          unit={unit}
          period={monthTitle + ' ' + day.day + '일'}
          books={day.completions.map(({ book }) => book)}
          bookHref={bookHref}
          day
        />
      )}
      {day && !hasBooks && !sentence && !showTodaySlot && !noteLinks && (
        <p className='text-sm text-text-subtle'>
          {isToday ? '오늘은 아직 기록이 없어요.' : '이날은 기록이 없어요.'}
        </p>
      )}

      {footerSlot}
    </aside>
  );
};

type RecordProps = {
  unit: string;
  period: string;
  books: Book[];
  bookHref: (book: Book) => string;
};

const AllCompletions = ({ period, books, bookHref, unit }: RecordProps) => (
  <Dialog>
    <DialogTrigger asChild>
      <button
        type='button'
        className='inline-flex min-h-9 items-center gap-1 whitespace-nowrap text-xs font-bold text-primary hover:underline'
      >
        전체 {books.length}
        {unit} 보기
        <ChevronRight aria-hidden size={14} />
      </button>
    </DialogTrigger>
    <RecordDialogContent title={period + ' 완독 ' + books.length + unit}>
      <RecordBooks books={books} bookHref={bookHref} />
    </RecordDialogContent>
  </Dialog>
);

const CompletionPreview = ({
  day,
  ...props
}: RecordProps & { day?: boolean }) => (
  <div>
    <div className='flex flex-wrap items-center justify-between gap-x-2'>
      <h4 className='text-xs font-medium text-text-subtle'>
        {day ? '완독한 책' : '이 달 완독한 책'}
      </h4>
      {props.books.length > PREVIEW_LIMIT && <AllCompletions {...props} />}
    </div>
    <RecordBooks
      books={props.books.slice(0, PREVIEW_LIMIT)}
      bookHref={props.bookHref}
      preview={day ? 'day' : 'month'}
    />
  </div>
);

const MonthOverview = ({
  isOwner,
  ...props
}: RecordProps & { isOwner: boolean }) => {
  // 빈 달 — 안내를 패널 가운데로. 문장 칸(footerSlot)은 mt-auto 로 그대로 바닥에 남는다
  if (props.books.length === 0) {
    return (
      <div className='flex flex-1 flex-col items-center justify-center gap-2 py-8 text-center'>
        <span
          aria-hidden
          className='grid size-12 place-items-center rounded-2xl border border-line-soft bg-gradient-to-b from-[var(--tint-blue-from)] to-[var(--tint-blue-to)] text-primary'
        >
          <BookOpen className='size-5' />
        </span>
        <p className='mt-1 text-sm font-bold text-text-strong'>
          이 달에 완독한 책이 없어요
        </p>
        {/* 기록하는 법은 주인에게만 — 방문자에겐 할 일이 아니다 */}
        {isOwner && (
          <p className='break-keep text-xs text-text-subtle'>
            책을 다 읽으면 그날 칸에 표지가 꽂혀요.
          </p>
        )}
      </div>
    );
  }

  return (
    <>
      <CompletionPreview {...props} />
      <p className='text-xs text-text-subtle'>
        날짜를 누르면 그날 기록만 보여요.
      </p>
    </>
  );
};

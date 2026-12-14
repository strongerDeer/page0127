/**
 * 1년 돌려보기(HJ, 2026-12-07 "이거 진짜 좋을 것 같아, 성장") — 1월부터 12월까지 책장이 차오른다.
 *
 * 장면 0 = 올해가 시작될 때(지난해까지 읽은 책), 장면 1~12 = 그달 말까지 읽은 책.
 * 다 읽은 날을 모르는 책은 "예전부터 있던 책"으로 보고 처음부터 꽂는다.
 * 해만 아는 책(completed_year)은 그해 12월에 꽂는다 — 달을 모르니 끝에 둔다.
 */
import { PRIVATE_BOOK_TITLE } from '@/entities/book/model/maskPrivateBook';

import type { ShelfBook } from './shelfLayout';

export const TIMELAPSE_STEPS = 13;

export const isOnShelfBy = (
  completedOn: string | null | undefined,
  year: number,
  step: number
): boolean => {
  if (!completedOn) return true;
  const bookYear = Number(completedOn.slice(0, 4));
  if (bookYear < year) return true;
  if (bookYear > year) return false;
  const month = completedOn.length >= 7 ? Number(completedOn.slice(5, 7)) : 12;
  return month <= step;
};

export type ReplayBook = {
  id: string;
  title: string;
  color: string;
  cover: string | null;
};

export const replayMonthBooks = (
  books: readonly Pick<ShelfBook, 'id' | 'title' | 'color' | 'completedOn' | 'detail' | 'kind' | 'art' | 'fallbackArt'>[],
  year: number,
  month: number
): ReplayBook[] => {
  if (month < 1 || month > 12) return [];
  return books
    .filter(
      (book) =>
        book.title !== PRIVATE_BOOK_TITLE &&
        isOnShelfBy(book.completedOn, year, month) &&
        !isOnShelfBy(book.completedOn, year, month - 1)
    )
    .map(({ id, title, color, detail, kind, art, fallbackArt }) => ({
      id,
      title,
      color,
      cover: detail?.cover ?? detail?.coverFallback ??
        (kind === 'cover' ? art ?? fallbackArt ?? null : null),
    }))
    .sort((a, b) => Number(Boolean(b.cover)) - Number(Boolean(a.cover)));
};

/** 월별 장면은 정오, 결산은 12월 밤. 재생과 영상 저장이 같은 시간표를 쓴다. */
export type TimelapseFrame = {
  step: number;
  minutes: number;
  lamp: number;
  duration: number;
  transition?: number;
  phase?: 'lights-out' | 'recap';
};

export const TIMELAPSE_FINALE_TRANSITION_MS = 1200;

export const TIMELAPSE_FRAMES: TimelapseFrame[] = [
  ...Array.from({ length: TIMELAPSE_STEPS - 1 }, (_, i) => ({
    step: i + 1,
    minutes: 12 * 60,
    lamp: 1,
    duration: i === 0 ? 1600 : 800,
  })),
  {
    step: TIMELAPSE_STEPS - 1,
    minutes: 22 * 60,
    lamp: 0,
    phase: 'lights-out',
    duration: TIMELAPSE_FINALE_TRANSITION_MS,
    transition: TIMELAPSE_FINALE_TRANSITION_MS,
  },
  {
    step: TIMELAPSE_STEPS - 1,
    minutes: 22 * 60,
    lamp: 0,
    phase: 'recap',
    duration: 3000,
    transition: 400,
  },
];

/** 데모 1년치가 쌓이는 권수 — 1월 1일 1권에서 12월 100권까지 */
export const DEMO_YEAR_TOTAL = 100;

/** 장면(step)까지 꽂혀 있는 데모 책 권수 — 0 → 1권, 12 → 100권으로 고르게 늘어난다 */
export const demoCountAt = (step: number): number =>
  Math.round(1 + ((DEMO_YEAR_TOTAL - 1) * step) / (TIMELAPSE_STEPS - 1));

/**
 * 데모 1년치(HJ 12/8 "1권부터 100권까지 쌓이는 걸로") — 예시 책 앞 100권에 다 읽은 날을 붙인다.
 * 실제 책이 적으면 고양이(50권) 같은 소품이 열리는 모습을 돌려보기로 볼 수 없어서다.
 * 첫 권은 지난해 마지막 날, 나머지는 권수가 늘어나는 달에 날짜를 고르게 흩어 달력 도장도 찍힌다.
 */
export const demoYear = <T extends { completedOn?: string | null }>(
  books: T[],
  year: number
): T[] =>
  books.slice(0, DEMO_YEAR_TOTAL).map((book, index) => {
    if (index === 0) return { ...book, completedOn: `${year - 1}-12-31` };
    let step = 1;
    while (demoCountAt(step) <= index) step += 1;
    const day = 1 + ((index * 7) % 28);
    const pad = (n: number) => String(n).padStart(2, '0');
    return { ...book, completedOn: `${year}-${pad(step)}-${pad(day)}` };
  });

export type YearSummary = {
  yearCount: number;
  /** 가장 많이 읽은 달(1~12), 올해 읽은 책이 없으면 null */
  bestMonth: number | null;
  bestMonthCount: number;
};

/**
 * 한 해 결산(HJ 12/8 "마지막엔 한 해 총 결산처럼") — 돌려보기 마지막 컷에 보여 줄 숫자.
 * 달을 모르는 책(해만 아는 책)은 올해 권수엔 넣고, 가장 많이 읽은 달 계산에선 뺀다.
 */
export const yearSummary = (
  books: { completedOn?: string | null }[],
  year: number
): YearSummary => {
  const thisYear = books.filter((book) =>
    book.completedOn?.startsWith(String(year))
  );
  const perMonth = new Map<number, number>();
  for (const book of thisYear) {
    if (!book.completedOn || book.completedOn.length < 7) continue;
    const month = Number(book.completedOn.slice(5, 7));
    perMonth.set(month, (perMonth.get(month) ?? 0) + 1);
  }
  let bestMonth: number | null = null;
  let bestMonthCount = 0;
  for (const [month, count] of perMonth) {
    if (count > bestMonthCount) {
      bestMonth = month;
      bestMonthCount = count;
    }
  }
  return { yearCount: thisYear.length, bestMonth, bestMonthCount };
};

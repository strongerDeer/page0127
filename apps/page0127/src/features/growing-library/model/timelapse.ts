/**
 * 1년 돌려보기(HJ, 2026-12-07 "이거 진짜 좋을 것 같아, 성장") — 1월부터 12월까지 책장이 차오른다.
 *
 * 장면 0 = 올해가 시작될 때(지난해까지 읽은 책), 장면 1~12 = 그달 말까지 읽은 책.
 * 다 읽은 날을 모르는 책은 "예전부터 있던 책"으로 보고 처음부터 꽂는다.
 * 해만 아는 책(completed_year)은 그해 12월에 꽂는다 — 달을 모르니 끝에 둔다.
 */
import { MAIN_CATEGORIES, type MainCategory, mapToMainCategory } from '@/shared/lib/categoryMapper';

import { PRIVATE_BOOK_TITLE } from '@/entities/book/model/maskPrivateBook';
import { getPersonalityFamilyName } from '@/entities/taste-analysis/model/personalityTypes';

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

type ReplaySource = Pick<ShelfBook, 'id' | 'title' | 'color' | 'completedOn' | 'detail' | 'kind' | 'art' | 'fallbackArt'>;

const toReplayBook = ({ id, title, color, detail, kind, art, fallbackArt }: ReplaySource): ReplayBook => ({
  id, title, color,
  cover: detail?.cover ?? detail?.coverFallback ??
    (kind === 'cover' ? art ?? fallbackArt ?? null : null),
});

export const replayMonthBooks = (
  books: readonly ReplaySource[],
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
    .map(toReplayBook)
    .sort((a, b) => Number(Boolean(b.cover)) - Number(Boolean(a.cover)));
};

/** 월별 장면은 정오, 결산은 12월 밤. 재생과 영상 저장이 같은 시간표를 쓴다. */
export type TimelapseFrame = {
  step: number;
  minutes: number;
  lamp: number;
  duration: number;
  transition?: number;
  phase?: 'intro' | 'lights-out' | 'recap' | 'reflection';
};

// 마지막 낮 장면도 step 12다. 밤으로 넘어갈 때만 현재 서재 배치를 복원한다.
export const isGrowthFrame = (frame: TimelapseFrame | null) =>
  frame !== null && (!frame.phase || frame.phase === 'intro');

export const growthBookOrder = (books: readonly ShelfBook[]) => {
  // 날짜 미상은 시작 장면, 연도만 있는 기록은 12월 말. 동률은 기존 순서를 유지한다.
  const date = ({ completedOn }: ShelfBook) =>
    completedOn?.length === 4 ? completedOn + '-12-31' : completedOn ?? '';
  return [...books].sort((a, b) => date(a).localeCompare(date(b)));
};

export const TIMELAPSE_FINALE_TRANSITION_MS = 1200;
export const REPLAY_GREETING_FADE_MS = 900;
// 1월 장면을 겹쳐 그리기 전에 제목만 먼저 지운다. 창문 글씨와 배경은 유지한다.
const INTRO_MS = 1800;
export const INTRO_TITLE_FADE_MS = 240;
export const INTRO_TITLE_FADE_START = INTRO_MS - INTRO_TITLE_FADE_MS - 60;
export const introTitleOpacity = (elapsed: number) =>
  Math.max(0, Math.min(1, 1 - (elapsed - INTRO_TITLE_FADE_START) / INTRO_TITLE_FADE_MS));
// 화면과 녹화가 같은 순서로 완독 수 → 월별 기록 → 분야를 보여 준다.
export const RECAP_REVEAL = {
  chart: 520,
  bar: (index: number) => 720 + index * 68,
  peak: 1870,
  favorite: 2180,
  duration: 380,
} as const;

const MONTH_TRANSITION_MS = 480;

export const TIMELAPSE_FRAMES: TimelapseFrame[] = [
  {
    step: 0,
    minutes: 12 * 60,
    lamp: 1,
    phase: 'intro',
    duration: INTRO_MS,
  },
  ...Array.from({ length: TIMELAPSE_STEPS - 1 }, (_, i) => ({
    step: i + 1,
    minutes: 12 * 60,
    lamp: 1,
    duration: i === 0 ? 1250 : 950,
    transition: MONTH_TRANSITION_MS,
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
    duration: 4750,
    transition: 400,
  },
  {
    step: TIMELAPSE_STEPS - 1,
    minutes: 22 * 60,
    lamp: 0,
    phase: 'reflection',
    duration: 4600,
    transition: 600,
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

/** Year-only records appear in December, matching the shelf replay. */
export const replayMonthlyCounts = (
  books: readonly { completedOn?: string | null }[],
  year: number
) => {
  const counts = Array<number>(12).fill(0);
  for (const { completedOn } of books) {
    if (completedOn?.slice(0, 4) !== String(year)) continue;
    const month = completedOn.length >= 7 ? Number(completedOn.slice(5, 7)) : 12;
    if (month >= 1 && month <= 12) counts[month - 1] += 1;
  }
  return counts;
};

/** 실제로 월을 아는 기록만 완독한 달과 연말 비중에 포함한다. */
export const replayHighlights = (
  books: readonly Pick<ShelfBook, 'completedOn' | 'category'>[],
  year: number
) => {
  const months = Array<boolean>(12).fill(false);
  const categories = new Map<MainCategory, { count: number; early: number; late: number }>();
  const january = new Set<MainCategory>();
  let earlyTotal = 0;
  let lateTotal = 0;
  for (const { completedOn, category } of books) {
    if (completedOn?.slice(0, 4) !== String(year)) continue;
    const month = Number(completedOn.slice(5, 7));
    const dated = month >= 1 && month <= 12;
    if (dated) months[month - 1] = true;
    const late = month === 11 || month === 12;
    if (late) lateTotal++;
    else if (dated) earlyTotal++;
    const name = mapToMainCategory(category ?? null);
    if (name === '기타') continue;
    if (month === 1) january.add(name);
    const stats = categories.get(name) ?? { count: 0, early: 0, late: 0 };
    stats.count++;
    if (late) stats.late++;
    else if (dated) stats.early++;
    categories.set(name, stats);
  }
  const max = Math.max(0, ...Array.from(categories.values(), ({ count }) => count));
  const leaders = MAIN_CATEGORIES.filter((name) => categories.get(name)?.count === max);
  const first = leaders[0];
  const top = first && categories.get(first);
  // 연간 순위와 별개로 1~10월 대비 11~12월의 완독 비중이 가장 많이 늘어난 분야를 찾는다.
  // 두 기간의 분모가 모든 분야에서 같으므로 교차 곱으로 비교한다.
  const changes = [...categories].map(([name, stats]) => ({
    name, ...stats, gain: stats.late * earlyTotal - stats.early * lateTotal,
  })).filter(({ gain, late }) => earlyTotal >= 2 && late >= 2 && gain > 0)
    .sort((a, b) => b.gain - a.gain);
  const shift = changes[0] && changes[0].gain !== changes[1]?.gain ? changes[0] : null;
  return {
    months,
    january: [...january],
    fields: categories.size,
    shift,
    lateTotal,
    category: top ? first : null,
    favorite: top ? {
      label: first.replaceAll('/', '·'),
      count: top.count,
      tied: leaders.length > 1,
      lateCount: top.late,
      lateTotal,
    } : null,
  };
};

const themeName = (category: MainCategory) =>
  category === '소설/시/희곡' ? '문학' : category.replaceAll('/', '·');

/** 분석이 없는 서재의 첫인상이나 프로필 문구를 분석 결과로 사용하지 않는다. */
type ReplayTaste = { title: string | null; headline: string | null; topics: readonly string[] };

const reflectionOpening = (
  taste: ReplayTaste | null,
  year: number,
  { fields, january, category }: ReturnType<typeof replayHighlights>
) => {
  const type = taste?.title?.trim();
  if (type === '장르를 가리지 않는 사람' && fields >= 4) {
    return `장르를 가리지 않고 ${fields}개 분야를 넘나든 한 해,`;
  }
  if (type && getPersonalityFamilyName(type)) {
    return `${type.replace(/ 사람$/, '')} 나의 ${year}년`;
  }
  const headline = taste?.headline?.trim();
  if (headline && headline.length <= 24) return headline;
  if (january.length === 2 && january.includes('경제/경영') && january.includes('과학/IT')) {
    return '일과 기술을 다룬 책으로 시작한 한 해,';
  }
  if (january.length === 1 && january[0] !== category) {
    return `${themeName(january[0])} 분야의 책으로 시작한 한 해,`;
  }
  return `${year}년, 내 서재에 남은 책들`;
};

export const replayReflection = (
  books: readonly ShelfBook[],
  year: number,
  taste: ReplayTaste | null = null
) => {
  const read = books.filter((book): book is ShelfBook & { completedOn: string } =>
    book.title !== PRIVATE_BOOK_TITLE && book.completedOn?.slice(0, 4) === String(year)
  ).sort((a, b) => a.completedOn.localeCompare(b.completedOn));
  const stats = replayHighlights(read, year);
  const { months, category, fields, favorite, shift, lateTotal } = stats;
  const active = months.flatMap((done, i) => done ? [i + 1] : []);
  const opening = reflectionOpening(taste, year, stats);
  const byField = (name: MainCategory) =>
    read.filter(book => mapToMainCategory(book.category ?? null) === name);
  const finish = (line: string, detail: string | null, picks: readonly ShelfBook[] = read) => ({
    opening, line, detail, covers: picks.map(toReplayBook).filter(book => book.cover).slice(-4),
  });

  if (!read.length) return finish('나의 독서 기록', null);
  if (read.length === 1) return finish('한 권으로 올해의 책장을 열었어요.', null);

  // 분석에 나온 관심사와 올해 실제로 읽은 분야가 겹칠 때만 연결한다.
  const interests = new Set(taste?.topics.map(mapToMainCategory));
  if (active.length === 12) {
    return finish('열두 달 내내 책과 함께했어요.', `매달 한 권 이상, 모두 ${read.length}권 완독`);
  }
  if (shift) {
    const theme = themeName(shift.name);
    const late = byField(shift.name).filter(book => ['11', '12'].includes(book.completedOn.slice(5, 7)));
    const line = shift.early === 0 && !interests.has(shift.name)
      ? `연말엔 ${theme}에도 손이 갔어요.`
      : `연말엔 ${theme}에 더 자주 손이 갔어요.`;
    return finish(line, `11~12월에 읽은 ${lateTotal}권 중 ${shift.late}권`, late);
  }

  // 완독 기록의 간격만 설명한다. 월 미상 기록이 있으면 공백을 추정하지 않는다.
  const resumed = active.find((month, i) => i > 0 && month - active[i - 1] >= 4);
  if (resumed && read.every(book => book.completedOn.length >= 7)) {
    const since = active[active.indexOf(resumed) - 1];
    return finish(`${resumed}월, 다시 한 권을 끝까지 읽었어요.`, `${since}월 이후 ${resumed - since}개월 만의 완독`,
      read.filter(book => Number(book.completedOn.slice(5, 7)) >= resumed));
  }
  const count = `올해 ${read.length}권 완독`;
  if (category && favorite && !favorite.tied && favorite.count >= 3 && favorite.count * 2 >= read.length) {
    const line = interests.has(category)
      ? `좋아하던 ${themeName(category)}에 깊이 빠진 한 해였어요.`
      : `${themeName(category)} 책을 한 권씩 이어 읽었어요.`;
    return finish(line, `${read.length}권 중 ${favorite.count}권이 ${favorite.label} 분야`, byField(category));
  }
  if (fields >= 4) {
    const picks = new Map<MainCategory, ShelfBook>();
    for (const book of read) {
      const field = mapToMainCategory(book.category ?? null);
      if (field !== '기타' && toReplayBook(book).cover) picks.set(field, book);
    }
    return finish(taste?.title === '장르를 가리지 않는 사람'
      ? '서로 다른 이야기가 책장에 모였어요.'
      : `${fields}개 분야를 두루 읽었어요.`, count, [...picks.values()]);
  }
  if (active.length >= 6) return finish(`${active.length}개월에 걸쳐 서재를 채웠어요.`, count);
  return finish(`올해 내 서재에 ${read.length}권이 더해졌어요.`, null);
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

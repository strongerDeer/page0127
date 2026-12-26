/**
 * 책 달력 날짜 규칙 — 화면 A(오늘의 문장 위 한 줄)와 B(한 달 목록)가 같은 함수를 쓴다 (2026-12-05 HJ A안)
 *
 * 왜 DB 가 아니라 여기서 계산하나
 * - "매년 4/23"처럼 연도를 무시하는 날, 연말을 넘는 기간, 2/29 같은 경우를 단위 테스트로 잡기 쉽다.
 * - DB(RLS)는 "공개된 줄만"이라는 권한만 맡는다. 줄이 수백 개 이하라 통째로 읽어도 가볍다.
 *
 * 날짜는 모두 한국 날짜 'YYYY-MM-DD' 문자열이다. 계산할 때만 UTC 자정으로 바꿔 하루 단위로 센다
 * — 로컬 시간대(서버는 UTC, HJ 맥은 KST)에 따라 날짜가 밀리지 않게.
 */
import type { BookEventKind, BookEventRow } from './types';

const DAY_MS = 24 * 60 * 60 * 1000;

const toUtcMs = (key: string) => Date.parse(`${key}T00:00:00Z`);
const fromUtcMs = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export const addDays = (key: string, days: number): string =>
  fromUtcMs(toUtcMs(key) + days * DAY_MS);

/** b - a (일) */
export const diffDays = (a: string, b: string): number =>
  Math.round((toUtcMs(b) - toUtcMs(a)) / DAY_MS);

const isLeapYear = (year: number) =>
  (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;

/** 'YYYY-MM' 의 마지막 날 */
export const lastDayOfMonth = (yearMonth: string): string => {
  const [y, m] = yearMonth.split('-').map(Number);
  return fromUtcMs(Date.UTC(y, m, 0));
};

/** 'YYYY-MM' 앞뒤 달 */
export const shiftMonth = (yearMonth: string, delta: number): string => {
  const [y, m] = yearMonth.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1 + delta, 1)).toISOString().slice(0, 7);
};

/** 한 번 열리는 기간 — 양 끝 포함 */
export type Occurrence = { start: string; end: string };

const spanDays = (row: BookEventRow) =>
  row.ends_on ? diffDays(row.starts_on, row.ends_on) : 0;

/** 해마다 돌아오는 항목을 그해 날짜로 — 2/29 는 평년엔 2/28 로 당긴다 */
const occurrenceInYear = (row: BookEventRow, year: number): Occurrence => {
  let monthDay = row.starts_on.slice(5);
  if (monthDay === '02-29' && !isLeapYear(year)) monthDay = '02-28';
  const start = `${year}-${monthDay}`;
  return { start, end: addDays(start, spanDays(row)) };
};

/** from~to(양 끝 포함)와 겹치는 모든 회차 */
export const occurrencesBetween = (
  row: BookEventRow,
  from: string,
  to: string
): Occurrence[] => {
  const overlaps = (o: Occurrence) => o.start <= to && o.end >= from;
  if (!row.repeats_yearly) {
    const once = { start: row.starts_on, end: row.ends_on ?? row.starts_on };
    return overlaps(once) ? [once] : [];
  }
  // 연말을 넘는 기간(12/20~1/5)은 전해 회차가 올해 초에 걸친다 → 한 해 앞부터 본다
  const result: Occurrence[] = [];
  for (let y = Number(from.slice(0, 4)) - 1; y <= Number(to.slice(0, 4)); y++) {
    const o = occurrenceInYear(row, y);
    if (overlaps(o)) result.push(o);
  }
  return result;
};

const occurrenceOn = (row: BookEventRow, day: string) =>
  occurrencesBetween(row, day, day)[0] ?? null;

/** 'M/D' — 한 줄 문구용 */
export const shortDate = (key: string) =>
  `${Number(key.slice(5, 7))}/${Number(key.slice(8, 10))}`;

// ───────────── A. 오늘의 문장 위 한 줄 ─────────────

/** 같은 날 여러 개면 이 순서로 하나 — 예매 소식 > 행사 > 전시 > 기념일 (12/5 기획 스펙) */
type NoticeKind = 'ticket' | BookEventKind;
const NOTICE_ORDER: readonly NoticeKind[] = [
  'ticket',
  'event',
  'exhibition',
  'day',
];

export type TodayNotice = {
  row: BookEventRow;
  kind: NoticeKind;
  /** 제목 뒤에 붙는 말 — "오늘 시작해요", "얼리버드 내일 마감" … */
  message: string;
};

/**
 * 전시·긴 기념일은 몇 주씩 이어진다 — 매일 같은 줄이 뜨면 아무도 안 본다.
 * 그래서 이 일수보다 긴 기간은 "시작하는 날"(전시는 "끝나기 7일 전부터"도)만 띄운다.
 */
const LONG_SPAN_DAYS = 7;
const CLOSING_SOON_DAYS = 7;

const ticketNotices = (row: BookEventRow, today: string): TodayNotice[] => {
  if (row.kind === 'day' || row.repeats_yearly) return [];
  const tomorrow = addDays(today, 1);
  const out: string[] = [];
  if (row.early_bird_starts_on === today) out.push('얼리버드 예매 시작');
  if (row.early_bird_ends_on === today) out.push('얼리버드 오늘 마감');
  if (row.early_bird_ends_on === tomorrow) out.push('얼리버드 내일 마감');
  if (row.ticket_starts_on === today) out.push('예매 시작');
  return out.map((message) => ({ row, kind: 'ticket', message }));
};

const periodNotice = (row: BookEventRow, today: string): TodayNotice | null => {
  const o = occurrenceOn(row, today);
  if (!o) return null;
  const isOneDay = o.start === o.end;
  const notice = (message: string): TodayNotice => ({
    row,
    kind: row.kind,
    message,
  });

  if (row.kind === 'event') {
    if (isOneDay) return notice('오늘이에요');
    if (o.start === today)
      return notice(`오늘 시작해요 · ~${shortDate(o.end)}`);
    if (o.end === today) return notice('오늘까지예요');
    return notice(`열리는 중이에요 · ~${shortDate(o.end)}`);
  }

  if (row.kind === 'exhibition') {
    if (o.start === today)
      return notice(`오늘 시작해요 · ~${shortDate(o.end)}`);
    if (o.end === today) return notice('오늘까지예요');
    if (diffDays(today, o.end) < CLOSING_SOON_DAYS)
      return notice(`곧 끝나요 · ~${shortDate(o.end)}`);
    return null;
  }

  // 기념일
  if (isOneDay) return notice('오늘이에요');
  if (diffDays(o.start, o.end) + 1 > LONG_SPAN_DAYS)
    return o.start === today ? notice('오늘부터예요') : null;
  return notice(
    o.start === today
      ? `오늘부터 · ~${shortDate(o.end)}`
      : `~${shortDate(o.end)}`
  );
};

/** 오늘(KST) 띄울 소식 전부 — 우선순위 순. 없으면 빈 배열 */
export const todayNotices = (
  rows: readonly BookEventRow[],
  today: string
): TodayNotice[] =>
  rows
    .filter((r) => r.is_published)
    .flatMap((r) => {
      const period = periodNotice(r, today);
      return [...ticketNotices(r, today), ...(period ? [period] : [])];
    })
    .sort(
      (a, b) =>
        NOTICE_ORDER.indexOf(a.kind) - NOTICE_ORDER.indexOf(b.kind) ||
        a.row.title.localeCompare(b.row.title, 'ko')
    );

// ───────────── B. 한 달 목록 ─────────────

export type MonthEntry =
  | {
      type: 'period';
      /** 목록에 놓일 날짜 — 이번 달 전에 시작했으면 1일 */
      date: string;
      occurrence: Occurrence;
      row: BookEventRow;
    }
  | {
      type: 'early_bird_start' | 'early_bird_end' | 'ticket_start';
      date: string;
      row: BookEventRow;
    };

export const TICKET_ENTRY_LABEL = {
  early_bird_start: '얼리버드 예매 시작',
  early_bird_end: '얼리버드 예매 마감',
  ticket_start: '예매 시작',
} as const;

/** 'YYYY-MM' 한 달 — 행사·전시·기념일 기간 + 예매 날짜 줄, 날짜순 */
/**
 * "다음 달 미리 보기" 한 줄 — 그 달에 **새로 시작하는** 일정 중 가장 빠른 것.
 * 이번 달부터 이어지는 전시는 이미 이번 달 목록에 있으니 뺀다(2026-12-05 HJ).
 */
export const nextMonthPreview = (
  rows: readonly BookEventRow[],
  yearMonth: string
): Extract<MonthEntry, { type: 'period' }> | undefined => {
  const first = `${yearMonth}-01`;
  return monthEntries(rows, yearMonth).find(
    (e): e is Extract<MonthEntry, { type: 'period' }> =>
      e.type === 'period' && e.occurrence.start >= first
  );
};

export const monthEntries = (
  rows: readonly BookEventRow[],
  yearMonth: string
): MonthEntry[] => {
  const first = `${yearMonth}-01`;
  const last = lastDayOfMonth(yearMonth);
  const inMonth = (d: string | null): d is string =>
    !!d && d >= first && d <= last;

  const entries = rows
    .filter((r) => r.is_published)
    .flatMap((row): MonthEntry[] => {
      const periods: MonthEntry[] = occurrencesBetween(row, first, last).map(
        (o) => ({
          type: 'period',
          date: o.start < first ? first : o.start,
          occurrence: o,
          row,
        })
      );
      if (row.kind === 'day' || row.repeats_yearly) return periods;
      const tickets: MonthEntry[] = [];
      if (inMonth(row.early_bird_starts_on))
        tickets.push({
          type: 'early_bird_start',
          date: row.early_bird_starts_on,
          row,
        });
      if (inMonth(row.early_bird_ends_on))
        tickets.push({
          type: 'early_bird_end',
          date: row.early_bird_ends_on,
          row,
        });
      if (inMonth(row.ticket_starts_on))
        tickets.push({ type: 'ticket_start', date: row.ticket_starts_on, row });
      return [...periods, ...tickets];
    });

  const order = (e: MonthEntry) => (e.type === 'period' ? 1 : 0);
  return entries.sort(
    (a, b) =>
      a.date.localeCompare(b.date) ||
      order(a) - order(b) ||
      a.row.title.localeCompare(b.row.title, 'ko')
  );
};

/** 오늘 열려 있는 전시 — 달력 페이지 맨 위 "지금 열리는 전시" */
export const ongoingExhibitions = (
  rows: readonly BookEventRow[],
  today: string
): { row: BookEventRow; occurrence: Occurrence }[] =>
  rows
    .filter((r) => r.is_published && r.kind === 'exhibition')
    .flatMap((row) => {
      const o = occurrenceOn(row, today);
      return o ? [{ row, occurrence: o }] : [];
    })
    .sort((a, b) => a.occurrence.end.localeCompare(b.occurrence.end));

// ───────────── B-1. 다가오는 일정 ─────────────

/** 다가오는 일정을 훑는 범위(개월) — 데이터는 HJ가 손으로 넣는 큰 행사뿐이라 1년 반이면 충분 */
const UPCOMING_MONTHS = 18;
const PAST_MONTHS = 12;

export type UpcomingGroups = {
  /** 오늘 열려 있는 일정(전시·행사·기념일) — 끝나는 날 빠른 순. 아래 월별에는 다시 나오지 않는다 */
  ongoing: Extract<MonthEntry, { type: 'period' }>[];
  /** 오늘 이후 시작하거나 열리는 일정이 있는 달만 — 'YYYY-MM' 오름차순 */
  months: { month: string; entries: MonthEntry[] }[];
  /** 이미 끝난 일정(최근 PAST_MONTHS개월) — 가까운 순. 화면에서는 접어 둔다 */
  past: Extract<MonthEntry, { type: 'period' }>[];
};

/**
 * "다가오는 일정" 한 화면용 묶음 (2026-12-05 HJ A안) — 진행 중은 한 번만, 월별은 일정 있는 달만.
 * 기존 위쪽 박스+아래 목록에 같은 전시가 두 번 나오던 중복을, 기간 일정을 "시작일 한 곳"에만 놓아 없앤다.
 */
export const upcomingGroups = (
  rows: readonly BookEventRow[],
  today: string
): UpcomingGroups => {
  const thisMonth = today.slice(0, 7);
  const isPeriod = (
    e: MonthEntry
  ): e is Extract<MonthEntry, { type: 'period' }> => e.type === 'period';

  const ongoing: UpcomingGroups['ongoing'] = [];
  const months: UpcomingGroups['months'] = [];
  const seenOngoing = new Set<string>();
  for (let i = 0; i < UPCOMING_MONTHS; i += 1) {
    const month = shiftMonth(thisMonth, i);
    const entries = monthEntries(rows, month).filter((e) => {
      if (!isPeriod(e)) return e.date >= today;
      if (e.occurrence.start > today) return true;
      // 오늘 열려 있는 회차 — 진행 중 칸으로(여러 달에 걸쳐도 한 번만)
      if (e.occurrence.end >= today) {
        const key = `${e.row.id}-${e.occurrence.start}`;
        if (!seenOngoing.has(key)) {
          seenOngoing.add(key);
          ongoing.push(e);
        }
      }
      return false;
    });
    if (entries.length > 0) months.push({ month, entries });
  }
  ongoing.sort(
    (a, b) =>
      a.occurrence.end.localeCompare(b.occurrence.end) ||
      a.row.title.localeCompare(b.row.title, 'ko')
  );

  const past: UpcomingGroups['past'] = [];
  const seenPast = new Set<string>();
  for (let i = 0; i <= PAST_MONTHS; i += 1) {
    for (const e of monthEntries(rows, shiftMonth(thisMonth, -i))) {
      if (!isPeriod(e) || e.occurrence.end >= today) continue;
      const key = `${e.row.id}-${e.occurrence.start}`;
      if (seenPast.has(key)) continue;
      seenPast.add(key);
      past.push(e);
    }
  }
  past.sort((a, b) => b.occurrence.start.localeCompare(a.occurrence.start));

  return { ongoing, months, past };
};

// ───────────── B-2. 캘린더형 보기 ─────────────

/** 'YYYY-MM' 달력 칸 — 일요일부터 한 주씩, 앞뒤 빈칸은 null */
export const monthGrid = (yearMonth: string): (string | null)[][] => {
  const first = `${yearMonth}-01`;
  const last = lastDayOfMonth(yearMonth);
  const lead = new Date(`${first}T00:00:00Z`).getUTCDay();
  const cells: (string | null)[] = Array.from({ length: lead }, () => null);
  for (let d = first; d <= last; d = addDays(d, 1)) cells.push(d);
  while (cells.length % 7) cells.push(null);
  const weeks: (string | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
};

/**
 * 하루 칸에 걸린 항목 — 그날 열려 있는 기간(행사·전시·기념일) + 그날의 예매 날짜.
 * 목록 보기(monthEntries)는 기간을 시작일에 한 번만 놓지만, 달력은 기간의 모든 날에 표시한다.
 */
export const dayEntries = (
  rows: readonly BookEventRow[],
  day: string
): MonthEntry[] =>
  monthEntries(rows, day.slice(0, 7))
    .filter((e) =>
      e.type === 'period'
        ? e.occurrence.start <= day && e.occurrence.end >= day
        : e.date === day
    )
    .map((e) => (e.type === 'period' ? { ...e, date: day } : e))
    .sort(
      (a, b) => (a.type === 'period' ? 1 : 0) - (b.type === 'period' ? 1 : 0)
    );

/** 캘린더 한 주 안의 막대 한 토막 — 여러 날 이어지는 일정은 한 줄로 잇는다(12/5 HJ "연결선") */
export type WeekBar = {
  entry: MonthEntry;
  /** 0(일)~6(토) — 이 주에서 막대가 시작·끝나는 칸 */
  startCol: number;
  endCol: number;
  /** 지난주(또는 지난달)부터 이어져 왔는지 / 다음 주로 이어지는지 — 끝을 둥글게 할지 정한다 */
  continuesLeft: boolean;
  continuesRight: boolean;
  /** 겹치지 않게 쌓은 줄 번호(0부터) */
  lane: number;
};

/**
 * 한 주(monthGrid 의 한 줄) 막대 배치.
 *
 * 글자는 막대 시작 칸에만 쓴다 — 주가 바뀌면 새 토막이 되어 그 주 첫 칸에 다시 이름이 나온다.
 * (끝 칸에만 쓰면 줄이 다음 주로 넘어갈 때 무슨 선인지 알 수 없다.)
 * 줄 배치는 단순 탐욕법: 먼저 시작하고 긴 것부터, 비어 있는 가장 위 줄에.
 */
export const weekBars = (
  rows: readonly BookEventRow[],
  week: readonly (string | null)[]
): WeekBar[] => {
  const days = week.filter((d): d is string => !!d);
  if (days.length === 0) return [];
  const weekStart = days[0];
  const weekEnd = days[days.length - 1];

  const segments = monthEntries(rows, weekStart.slice(0, 7)).flatMap(
    (e): Omit<WeekBar, 'lane'>[] => {
      // 전시는 몇 달씩 이어져 막대 줄을 다 차지한다 → 막대에서 빼고 칸 표시·패널로 보여 준다(12/9 HJ)
      if (e.type === 'period' && e.row.kind === 'exhibition') return [];
      const start = e.type === 'period' ? e.occurrence.start : e.date;
      const end = e.type === 'period' ? e.occurrence.end : e.date;
      const segStart = start < weekStart ? weekStart : start;
      const segEnd = end > weekEnd ? weekEnd : end;
      if (segStart > segEnd) return [];
      return [
        {
          entry: e,
          startCol: week.indexOf(segStart),
          endCol: week.indexOf(segEnd),
          continuesLeft: start < segStart,
          continuesRight: end > segEnd,
        },
      ];
    }
  );

  // 원래 시작일 → 끝일 늦은 것 순: 같은 전시가 주마다 같은 줄에 머물게(주 안 길이로 정렬하면 줄이 바뀐다)
  const span = (e: MonthEntry) =>
    e.type === 'period'
      ? [e.occurrence.start, e.occurrence.end]
      : [e.date, e.date];
  segments.sort((a, b) => {
    const [as, ae] = span(a.entry);
    const [bs, be] = span(b.entry);
    return (
      a.startCol - b.startCol || as.localeCompare(bs) || be.localeCompare(ae)
    );
  });

  const laneEnds: number[] = []; // 줄마다 마지막으로 찬 칸
  return segments.map((s) => {
    let lane = laneEnds.findIndex((end) => end < s.startCol);
    if (lane === -1) lane = laneEnds.length;
    laneEnds[lane] = s.endCol;
    return { ...s, lane };
  });
};

/**
 * 하루 칸에 달 "그날 열려 있는 전시 개수" — 시작·끝 구분 없이 기간 안의 모든 날 센다 (12/9 HJ A안)
 * 상세(끝나는 날 등)는 달력 위 "지금 열리는 전시" 패널과 날짜를 눌렀을 때 목록이 보여 준다.
 */
export const exhibitionOpenCount = (
  rows: readonly BookEventRow[],
  day: string
): number => {
  let open = 0;
  for (const row of rows) {
    if (!row.is_published || row.kind !== 'exhibition') continue;
    if (occurrenceOn(row, day)) open += 1;
  }
  return open;
};

export const calendarEntryId = (entry: MonthEntry) =>
  `event-${entry.row.id}-${entry.type}-${entry.date}`;


// 같은 행사의 예매·개막·마감 중 가장 가까운 날짜만 노출한다.
export function upcomingPicks(rows: readonly BookEventRow[], today: string) {
  const { ongoing, months } = upcomingGroups(rows, today);
  const picks: MonthEntry[] = [];
  for (const entry of [
    ...ongoing.filter((e) => e.occurrence.start === today),
    ...months.flatMap((month) => month.entries),
  ]) {
    if (picks.some((p) => p.row.id === entry.row.id)) continue;
    picks.push(entry);
    if (picks.length === 3) break;
  }
  return picks;
}

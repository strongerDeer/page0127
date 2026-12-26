import { describe, expect, it } from 'vitest';

import {
  calendarEntryId,
  monthEntries,
  nextMonthPreview,
  occurrencesBetween,
  ongoingExhibitions,
  shiftMonth,
  todayNotices,
  upcomingGroups,
  upcomingPicks,
} from './bookCalendar';

import type { BookEventRow } from './types';

const row = (over: Partial<BookEventRow>): BookEventRow => ({
  id: over.id ?? over.title ?? 'x',
  kind: 'day',
  title: '항목',
  summary: '',
  place: null,
  link_url: null,
  starts_on: '2027-01-01',
  ends_on: null,
  repeats_yearly: false,
  early_bird_starts_on: null,
  early_bird_ends_on: null,
  ticket_starts_on: null,
  ticket_ends_on: null,
  ticket_url: null,
  price_note: null,
  is_published: true,
  poster_url: null,
  ...over,
});

const bookFair = row({
  kind: 'event',
  title: '2027 서울국제도서전',
  starts_on: '2027-06-16',
  ends_on: '2027-06-20',
  early_bird_starts_on: '2027-05-01',
  early_bird_ends_on: '2027-05-20',
  ticket_starts_on: '2027-05-21',
});
const bookDay = row({
  title: '세계 책과 저작권의 날',
  starts_on: '2026-04-23',
  repeats_yearly: true,
});
const readingMonth = row({
  title: '독서의 달',
  starts_on: '2026-09-01',
  ends_on: '2026-09-30',
  repeats_yearly: true,
});

describe('occurrencesBetween', () => {
  it('해마다 돌아오는 날은 연도를 무시하고 그해 날짜로 펼친다', () => {
    expect(occurrencesBetween(bookDay, '2030-04-01', '2030-04-30')).toEqual([
      { start: '2030-04-23', end: '2030-04-23' },
    ]);
  });

  it('연말을 넘는 기간은 전해 회차가 새해 초에 걸린다', () => {
    const winter = row({
      starts_on: '2026-12-28',
      ends_on: '2027-01-03',
      repeats_yearly: true,
    });
    expect(occurrencesBetween(winter, '2031-01-01', '2031-01-31')).toEqual([
      { start: '2030-12-28', end: '2031-01-03' },
    ]);
  });

  it('2/29 는 평년에 2/28 로 당긴다', () => {
    const leap = row({ starts_on: '2028-02-29', repeats_yearly: true });
    expect(occurrencesBetween(leap, '2029-02-01', '2029-02-28')[0].start).toBe(
      '2029-02-28'
    );
  });

  it('한 번뿐인 행사는 그 해에만 있다', () => {
    expect(occurrencesBetween(bookFair, '2028-06-01', '2028-06-30')).toEqual(
      []
    );
  });
});

describe('todayNotices — 오늘의 문장 위 한 줄', () => {
  it('아무것도 없는 날은 빈 배열(평소 화면 그대로)', () => {
    expect(todayNotices([bookFair, bookDay], '2027-03-03')).toEqual([]);
  });

  it('행사는 기간 내내, 첫날·마지막 날 문구가 다르다', () => {
    expect(todayNotices([bookFair], '2027-06-16')[0].message).toBe(
      '오늘 시작해요 · ~6/20'
    );
    expect(todayNotices([bookFair], '2027-06-18')[0].message).toBe(
      '열리는 중이에요 · ~6/20'
    );
    expect(todayNotices([bookFair], '2027-06-20')[0].message).toBe(
      '오늘까지예요'
    );
  });

  it('얼리버드 시작·마감 전날·당일, 일반 예매 시작일에 뜬다', () => {
    const msg = (d: string) =>
      todayNotices([bookFair], d).map((n) => n.message);
    expect(msg('2027-05-01')).toEqual(['얼리버드 예매 시작']);
    expect(msg('2027-05-10')).toEqual([]);
    expect(msg('2027-05-19')).toEqual(['얼리버드 내일 마감']);
    expect(msg('2027-05-20')).toEqual(['얼리버드 오늘 마감']);
    expect(msg('2027-05-21')).toEqual(['예매 시작']);
  });

  it('전시는 시작하는 날과 끝나기 7일 전부터만', () => {
    const ex = row({
      kind: 'exhibition',
      title: '책 전시',
      starts_on: '2027-03-01',
      ends_on: '2027-04-30',
    });
    const msg = (d: string) => todayNotices([ex], d)[0]?.message ?? null;
    expect(msg('2027-03-01')).toBe('오늘 시작해요 · ~4/30');
    expect(msg('2027-03-15')).toBeNull();
    expect(msg('2027-04-23')).toBeNull();
    expect(msg('2027-04-24')).toBe('곧 끝나요 · ~4/30');
    expect(msg('2027-04-30')).toBe('오늘까지예요');
  });

  it('한 달짜리 기념일은 첫날만', () => {
    expect(todayNotices([readingMonth], '2027-09-01')[0].message).toBe(
      '오늘부터예요'
    );
    expect(todayNotices([readingMonth], '2027-09-15')).toEqual([]);
  });

  it('겹치면 예매 소식 > 행사 > 전시 > 기념일', () => {
    const fair = row({
      ...bookFair,
      id: 'f',
      starts_on: '2027-04-20',
      ends_on: '2027-04-25',
      early_bird_ends_on: '2027-04-23',
    });
    const kinds = todayNotices([bookDay, fair], '2027-04-23').map(
      (n) => n.kind
    );
    expect(kinds).toEqual(['ticket', 'event', 'day']);
  });

  it('공개를 끈 줄은 어디에도 안 나온다', () => {
    expect(
      todayNotices([{ ...bookDay, is_published: false }], '2027-04-23')
    ).toEqual([]);
  });
});

describe('monthEntries — 한 달 목록', () => {
  it('예매 날짜도 따로 줄로, 같은 날이면 예매 줄이 먼저', () => {
    const may = monthEntries([bookFair], '2027-05').map((e) => [
      e.date,
      e.type,
    ]);
    expect(may).toEqual([
      ['2027-05-01', 'early_bird_start'],
      ['2027-05-20', 'early_bird_end'],
      ['2027-05-21', 'ticket_start'],
    ]);
  });

  it('지난달에 시작한 기간은 1일에 놓는다', () => {
    const ex = row({
      kind: 'exhibition',
      starts_on: '2027-03-10',
      ends_on: '2027-04-30',
    });
    expect(monthEntries([ex], '2027-04')[0].date).toBe('2027-04-01');
  });

  it('해마다 돌아오는 기념일은 어느 해 달력에도 나온다', () => {
    expect(monthEntries([bookDay], '2031-04').map((e) => e.date)).toEqual([
      '2031-04-23',
    ]);
  });
});

describe('ongoingExhibitions', () => {
  it('오늘 열린 전시만, 빨리 끝나는 순', () => {
    const a = row({
      id: 'a',
      kind: 'exhibition',
      starts_on: '2027-03-01',
      ends_on: '2027-05-31',
    });
    const b = row({
      id: 'b',
      kind: 'exhibition',
      starts_on: '2027-03-10',
      ends_on: '2027-04-10',
    });
    const c = row({
      id: 'c',
      kind: 'exhibition',
      starts_on: '2027-06-01',
      ends_on: '2027-06-30',
    });
    expect(
      ongoingExhibitions([a, b, c], '2027-04-01').map((e) => e.row.id)
    ).toEqual(['b', 'a']);
  });
});

describe('shiftMonth', () => {
  it('해를 넘긴다', () => {
    expect(shiftMonth('2027-12', 1)).toBe('2028-01');
    expect(shiftMonth('2027-01', -1)).toBe('2026-12');
  });
});

describe('monthGrid · dayEntries — 캘린더형', () => {
  it('일요일부터 7칸씩, 앞뒤는 빈칸', async () => {
    const { monthGrid } = await import('./bookCalendar');
    const weeks = monthGrid('2027-06'); // 2027-06-01 은 화요일
    expect(weeks[0]).toEqual([
      null,
      null,
      '2027-06-01',
      '2027-06-02',
      '2027-06-03',
      '2027-06-04',
      '2027-06-05',
    ]);
    expect(weeks.every((w) => w.length === 7)).toBe(true);
    expect(weeks.flat().filter(Boolean)).toHaveLength(30);
  });

  it('기간은 모든 날 칸에, 예매 날짜는 그날 칸에', async () => {
    const { dayEntries } = await import('./bookCalendar');
    expect(dayEntries([bookFair], '2027-06-18').map((e) => e.type)).toEqual([
      'period',
    ]);
    expect(dayEntries([bookFair], '2027-05-20').map((e) => e.type)).toEqual([
      'early_bird_end',
    ]);
    expect(dayEntries([bookFair], '2027-05-10')).toEqual([]);
  });
});

describe('weekBars — 이어지는 막대', () => {
  // 전시는 막대에서 빠졌으므로(아래 따로 검증) 긴 일정은 행사로 시험한다
  const longShow = row({
    id: 'show',
    kind: 'event',
    title: '긴 전시',
    starts_on: '2027-04-28',
    ends_on: '2027-07-10',
  });

  it('달 내내 이어지는 전시는 주마다 한 토막, 양 끝은 이어짐 표시', async () => {
    const { monthGrid, weekBars } = await import('./bookCalendar');
    const weeks = monthGrid('2027-06');
    const first = weekBars([longShow], weeks[0]);
    expect(first).toHaveLength(1);
    expect(first[0]).toMatchObject({
      startCol: 2, // 6/1 화요일
      endCol: 6,
      continuesLeft: true,
      continuesRight: true,
      lane: 0,
    });
    const mid = weekBars([longShow], weeks[2]);
    expect(mid[0]).toMatchObject({ startCol: 0, endCol: 6 });
  });

  it('주 안에서 시작·끝나는 행사는 그 칸만, 겹치면 아래 줄로', async () => {
    const { monthGrid, weekBars } = await import('./bookCalendar');
    const weeks = monthGrid('2027-06');
    // 6/13(일)~6/19(토) 주 — 도서전 6/16~20 은 수~토, 다음 주로 이어짐
    const bars = weekBars([longShow, bookFair], weeks[2]);
    const fair = bars.find((b) => b.entry.row.id === bookFair.id);
    expect(fair).toMatchObject({
      startCol: 3,
      endCol: 6,
      continuesLeft: false,
      continuesRight: true,
      lane: 1,
    });
  });

  it('겹치지 않으면 같은 줄을 다시 쓴다', async () => {
    const { monthGrid, weekBars } = await import('./bookCalendar');
    const a = row({ id: 'a', starts_on: '2027-06-01' });
    const b = row({ id: 'b', starts_on: '2027-06-03' });
    const bars = weekBars([a, b], monthGrid('2027-06')[0]);
    expect(bars.map((x) => x.lane)).toEqual([0, 0]);
  });
});

describe('전시는 막대에서 빠지고 칸에 열린 개수만 표시', () => {
  const show = row({
    id: 'ex',
    kind: 'exhibition',
    starts_on: '2027-06-01',
    ends_on: '2027-06-20',
  });

  it('weekBars 에 전시 기간 막대가 없다', async () => {
    const { monthGrid, weekBars } = await import('./bookCalendar');
    expect(weekBars([show], monthGrid('2027-06')[1])).toEqual([]);
  });

  it('기간 안의 모든 날 열려 있는 전시 개수를 센다', async () => {
    const { exhibitionOpenCount } = await import('./bookCalendar');
    const other = row({
      id: 'ex2',
      kind: 'exhibition',
      starts_on: '2027-06-01',
      ends_on: '2027-06-30',
    });
    expect(exhibitionOpenCount([show, other], '2027-06-01')).toBe(2);
    expect(exhibitionOpenCount([show, other], '2027-06-10')).toBe(2);
    expect(exhibitionOpenCount([show, other], '2027-06-20')).toBe(2);
    expect(exhibitionOpenCount([show, other], '2027-06-25')).toBe(1);
    expect(exhibitionOpenCount([show, other], '2027-07-01')).toBe(0);
  });
});

describe('nextMonthPreview — 다음 달 미리 보기', () => {
  it('이번 달부터 이어지는 전시는 빼고, 새로 시작하는 일정을 고른다', () => {
    const ongoing = row({
      id: 'ongoing',
      kind: 'exhibition',
      starts_on: '2026-04-28',
      ends_on: '2027-03-21',
    });
    const fresh = row({
      id: 'fresh',
      kind: 'event',
      starts_on: '2027-01-15',
      ends_on: '2027-01-16',
    });
    expect(nextMonthPreview([ongoing, fresh], '2027-01')?.row.id).toBe('fresh');
  });

  it('새로 시작하는 일정이 없으면 없음', () => {
    const ongoing = row({
      kind: 'exhibition',
      starts_on: '2026-04-28',
      ends_on: '2027-03-21',
    });
    expect(nextMonthPreview([ongoing], '2027-01')).toBeUndefined();
  });
});

describe('upcomingGroups — 다가오는 일정', () => {
  const today = '2026-12-05';
  const exhibition = row({
    id: 'ex',
    kind: 'exhibition',
    title: '유산전',
    starts_on: '2026-11-01',
    ends_on: '2027-03-21',
  });
  const march = row({
    id: 'fair',
    kind: 'event',
    title: '도서전',
    starts_on: '2027-06-16',
    ends_on: '2027-06-20',
  });
  const ended = row({
    id: 'old',
    kind: 'event',
    title: '지난 행사',
    starts_on: '2026-11-10',
    ends_on: '2026-11-12',
  });

  it('진행 중 전시는 위쪽에 한 번만, 월별에는 다시 나오지 않는다', () => {
    const g = upcomingGroups([exhibition, march, ended], today);
    expect(g.ongoing.map((e) => e.row.id)).toEqual(['ex']);
    const ids = g.months.flatMap((m) => m.entries.map((e) => e.row.id));
    expect(ids).not.toContain('ex');
  });

  it('일정 있는 달만 묶는다', () => {
    const g = upcomingGroups([exhibition, march], today);
    expect(g.months.map((m) => m.month)).toEqual(['2027-06']);
  });

  it('끝난 일정은 지난 일정으로', () => {
    const g = upcomingGroups([exhibition, march, ended], today);
    expect(g.past.map((e) => e.row.id)).toEqual(['old']);
  });
});

it('둘러보기는 오늘부터 공개 일정 세 건을 고르고 같은 행사의 예매와 개막을 중복하지 않는다', () => {
  const entries = upcomingPicks(
    [
      bookFair,
      row({ title: '비공개', is_published: false }),
      row({ title: '오늘', starts_on: '2027-04-30' }),
      row({ title: '어제', starts_on: '2027-04-29' }),
      row({ title: '다음', starts_on: '2027-06-17' }),
      row({ title: '나중', starts_on: '2027-07-02' }),
    ],
    '2027-04-30'
  );
  expect(entries.map((e) => [e.row.title, e.date])).toEqual([
    ['오늘', '2027-04-30'],
    [bookFair.title, '2027-05-01'],
    ['다음', '2027-06-17'],
  ]);
});

it('여러 달에 걸친 전시의 월별 링크를 구분하고 개막일로 연결한다', () => {
  const rows = [row({kind:'exhibition',starts_on:'2026-12-30',ends_on:'2027-02-21'})];
  const today = '2026-12-26';
  const ids = upcomingGroups(rows, today).months.flatMap(m => m.entries.map(calendarEntryId));
  expect(new Set(ids).size).toBe(3);
  expect(upcomingPicks(rows,today).map(calendarEntryId)).toEqual([ids[0]]);
});

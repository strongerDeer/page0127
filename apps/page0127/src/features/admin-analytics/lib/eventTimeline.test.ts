import { describe, expect, it } from 'vitest';

import { type DateRange, listDateKeys } from '@/shared/lib/admin/dateRange';
import { CTA_LOCATIONS } from '@/shared/lib/analytics/trackEvent';

import {
  CATALOG_EVENTS,
  parseDailyEvents,
  parseEventTotals,
  parseHourlyEvents,
  parseLocationTotals,
  parseRealtimeEvents,
  toDailyEventsRequest,
  toLocationTotalsRequest,
} from './eventTimeline';

const range = (from: string, to: string, days: number): DateRange => ({
  preset: 'custom',
  from,
  to,
  days,
  includesToday: false,
  label: '',
});

const row = (dims: string[], ...metrics: number[]) => ({
  dimensionValues: dims.map((value) => ({ value })),
  metricValues: metrics.map((m) => ({ value: String(m) })),
});

const find = (groups: ReturnType<typeof parseDailyEvents>, name: string) =>
  groups.flatMap((g) => g.rows).find((r) => r.name === name);

describe('eventTimeline', () => {
  it('줄 id 는 겹치지 않는다(쪼갠 cta_click 포함)', () => {
    const groups = parseDailyEvents([], ['2026-11-26']);
    const ids = groups.flatMap((g) => g.rows).map((r) => r.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.length).toBe(CATALOG_EVENTS.length);
  });

  it('모든 CtaLocation 이 어드민 줄 하나에 배정돼 있다(새 곳을 더하면 여기서 알려 준다)', () => {
    const assigned = CATALOG_EVENTS.flatMap((e) =>
      e.name === 'cta_click' && Array.isArray(e.locations) ? e.locations : []
    );
    for (const loc of CTA_LOCATIONS) {
      expect(assigned.filter((a) => a === loc)).toHaveLength(1);
    }
  });

  it('cta_click 은 location 으로 줄을 나누고, 모르는 location 은 나머지 줄로 간다', () => {
    const groups = parseDailyEvents(
      [
        row(['cta_click', '20261126', 'cover_belt'], 1),
        row(['cta_click', '20261126', 'library_bottom'], 2),
        row(['cta_click', '20261126', 'typing_rank_login'], 3),
        row(['cta_click', '20261126', 'new_place'], 4),
        row(['cta_click', '20261126', '(not set)'], 5),
        row(['sign_up', '20261126', '(not set)'], 6),
      ],
      ['2026-11-26']
    );
    const byId = (id: string) =>
      groups.flatMap((g) => g.rows).find((r) => r.id === id)?.total;
    expect(byId('cta_click:library_bottom')).toBe(5); // 가입 유도 버튼
    expect(byId('cta_click:cover_belt')).toBe(1); // 홈 띠지 배너
    expect(byId('cta_click:rest')).toBe(9);
    expect(byId('sign_up')).toBe(6);
    // 가입 묶음엔 띠지 클릭이 섞이지 않는다
    const signup = groups.find((g) => g.key === 'signup');
    expect(signup?.rows.find((r) => r.name === 'cta_click')?.total).toBe(5);
  });

  it('가입 현황에서 로그인 시작과 관측된 결과를 각각 센다', () => {
    const names = [
      'login_start',
      'social_auth_start',
      'login_success',
      'login_existing',
      'login_signup_pending',
      'login_cancelled',
      'login_failed',
      'login_interrupted',
      'login_outcome_unknown',
      'onboarding_start',
    ];
    const events = parseDailyEvents(
      names.map((name, index) =>
        row([name, '20261126', '(not set)'], 12 - index)
      ),
      ['2026-11-26']
    );
    const signup = events.find((group) => group.key === 'signup')!;
    expect(
      signup.rows
        .filter(({ name }) => names.includes(name))
        .map(({ name, total }) => [name, total])
    ).toEqual(names.map((name, index) => [name, 12 - index]));
  });

  it('31일을 넘는 선택 기간도 첫날과 마지막 날을 집계한다', () => {
    const selected = range('2025-12-12', '2026-12-12', 366);
    const days = listDateKeys(selected);
    const request = toDailyEventsRequest(selected);
    const groups = parseDailyEvents(
      [
        row(['typing_start', '20251212', '(not set)'], 4),
        row(['typing_start', '20261212', '(not set)'], 3),
      ],
      days
    );

    expect(request.dateRanges).toEqual([
      { startDate: '2025-12-12', endDate: '2026-12-12' },
    ]);
    const typing = find(groups, 'typing_start');
    expect(typing?.counts).toHaveLength(366);
    expect(typing?.counts[0]).toBe(4);
    expect(typing?.counts.at(-1)).toBe(3);
    expect(typing?.total).toBe(7);
  });

  it('날짜 칸: 0건인 날도 칸을 깔고, 목록에 없는 날은 버린다', () => {
    const days = ['2026-11-25', '2026-11-26'];
    const groups = parseDailyEvents(
      [
        row(['typing_start', '20261126', '(not set)'], 3),
        row(['typing_start', '20261101', '(not set)'], 9),
      ],
      days
    );
    expect(find(groups, 'typing_start')).toMatchObject({
      counts: [0, 3],
      total: 3,
    });
    expect(find(groups, 'daily_sentence_draw')?.counts).toEqual([0, 0]);
  });

  it('시간 칸: 앞 24칸 어제, 뒤 24칸 오늘', () => {
    const groups = parseHourlyEvents(
      [
        row(['sign_up', '2026112514', '(not set)'], 1),
        row(['sign_up', '2026112609', '(not set)'], 2),
        row(['sign_up', '2026112409', '(not set)'], 5), // 그제는 버린다
      ],
      '2026-11-26'
    );
    const r = find(groups, 'sign_up');
    expect(r?.counts).toHaveLength(48);
    expect(r?.counts[14]).toBe(1);
    expect(r?.counts[24 + 9]).toBe(2);
    expect(r?.total).toBe(3);
  });

  it('실시간: 이름을 화면 이름으로 바꾸고 많은 순', () => {
    expect(
      parseRealtimeEvents([
        row(['typing_start'], 1),
        row(['typing_page_complete'], 4),
        row(['cta_click'], 2),
      ])
    ).toEqual([
      { name: 'typing_page_complete', label: '쪽 완료', count: 4 },
      { name: 'cta_click', label: '버튼·배너 클릭 (합계)', count: 2 },
      { name: 'typing_start', label: '필사 시작', count: 1 },
    ]);
  });

  it('합계: GA 가 안 준 이벤트도 0 으로 채운다', () => {
    expect(
      parseEventTotals(
        [row(['typing_start'], 5, 3)],
        ['typing_start', 'typing_rank_join']
      )
    ).toEqual({
      typing_start: { count: 5, users: 3 },
      typing_rank_join: { count: 0, users: 0 },
    });
  });

  it('location 별 합계: 이름:location 열쇠, 안 온 곳·목록 밖은 0/무시', () => {
    expect(
      parseLocationTotals(
        [row(['sentence'], 4, 2), row(['library'], 9, 5)],
        'share_click',
        ['sentence', 'typing_result']
      )
    ).toEqual({
      'share_click:sentence': { count: 4, users: 2 },
      'share_click:typing_result': { count: 0, users: 0 },
    });
  });

  it('location 별 요청: 이벤트 이름과 location 둘 다로 거른다', () => {
    const req = toLocationTotalsRequest(
      range('2026-11-24', '2026-11-30', 7),
      'share_click',
      ['sentence']
    );
    expect(req.dimensions).toEqual([{ name: 'customEvent:location' }]);
    expect(req.dimensionFilter.andGroup.expressions).toHaveLength(2);
  });
});

it('같은 위치의 노출·클릭, 회원 등록·가입, 이전 홈·현재 띠지를 분리한다', () => {
  const events = [
    ['home_cta_view', 'home_cover_join'],
    ['cta_click', 'home_cover_join'],
    ['cta_click', 'taste_test_join'],
    ['cta_click', 'taste_test_add'],
    ['cta_click', 'hero_banner'],
    ['cta_click', 'cover_belt'],
  ] as const;
  const groups = parseDailyEvents(
    events.map(([name, location], i) =>
      row([name, '20270103', location], i + 1)
    ),
    ['2027-01-03']
  );
  const rows = groups.flatMap((group) => group.rows);
  events.forEach(([name, location], i) => {
    expect(rows.find((item) => item.id === name + ':' + location)?.total).toBe(
      i + 1
    );
  });
  expect(rows.find((item) => item.id === 'cta_click:rest')?.total).toBe(0);
});

import { addDays, type DateRange } from '@/shared/lib/admin/dateRange';
import {
  type AnalyticsEvent,
  type CtaLocation,
  RENEWAL_LOCATIONS,
  STORY_BOOK_CTA_LOCATION,
} from '@/shared/lib/analytics/trackEvent';

import { RENEWAL_CTA_LABELS } from './gaEvents';

import type { GaRow } from './ga4Reports';

/**
 * 유입분석 '이벤트 현황' — 어떤 GA 이벤트가 언제 났나.
 *
 * 이름은 trackEvent.ts 의 AnalyticsEvent 에서만 고를 수 있게 타입을 묶었다(오타·옛 이름 방지).
 * 새 이벤트를 심으면 여기에 한 줄 넣어야 판에 나온다 — 넣지 않은 이벤트는 GA 에 묻지 않는다.
 * 묶음 순서 = 화면 순서. 'GA 자동'(page_view 등)은 숫자가 커서 판을 덮으니 넣지 않는다.
 */
type CatalogEvent = {
  name: AnalyticsEvent;
  label: string;
  /**
   * 한 이벤트를 GA 파라미터 `location` 으로 쪼개 여러 줄로 보일 때만 쓴다(버튼별 노출·클릭).
   * 목록이면 그 location 만 세고, 'rest' 면 같은 이름의 다른 줄이 안 가져간 나머지(location 없음 포함)를 센다.
   */
  locations?: readonly CtaLocation[] | 'rest';
};

/**
 * cta_click 은 버튼·배너 여러 곳을 한 이름으로 보내서(location 으로 구분) 한 줄로 두면
 * 띠지 배너 클릭도 '가입' 칸에 섞여 보인다(HJ 2026-11-29). 그래서 가입·로그인으로 가는 곳만
 * '가입' 묶음에 두고 나머지는 '배너·버튼' 묶음으로 나눈다. 새 location 을 심으면 여기 한 곳에 더하고,
 * 안 더해도 '그 밖의 버튼' 줄에 잡혀서 합계는 빠지지 않는다.
 */
const SIGNUP_CTA_LOCATIONS = [
  'library_bottom',
  'typing_progress_login',
  'typing_rank_login',
  'compatibility_guest_login',
  'sentence_join',
  'official_library_sticky',
] as const satisfies readonly CtaLocation[];

export const EVENT_GROUPS: {
  key: string;
  label: string;
  events: CatalogEvent[];
}[] = [
  {
    key: 'sentence',
    label: '오늘의 문장',
    events: [
      { name: 'daily_sentence_draw', label: '뽑기' },
      { name: 'daily_sentence_copy', label: '문장 복사' },
    ],
  },
  {
    key: 'typing',
    label: '온라인 필사',
    events: [
      { name: 'typing_start', label: '필사 시작' },
      { name: 'typing_page_complete', label: '쪽 완료' },
      {
        name: 'cta_click',
        label: '필사 결과에서 로그인',
        locations: ['typing_result_login'],
      },
      { name: 'typing_progress_restored', label: '필사 이어 쓰기 복귀' },
      { name: 'typing_guest_page_saved', label: '로그인 전 완료한 쪽 저장' },
      { name: 'typing_page_saved', label: '로그인 후 필사 저장' },
      { name: 'typing_chapter_complete', label: '장 완료' },
      { name: 'typing_rank_join', label: '랭킹 등록' },
    ],
  },
  {
    key: 'story-polls',
    label: '책 이야기 투표',
    events: [
      { name: 'story_poll_view', label: '투표 화면 노출' },
      { name: 'story_poll_vote', label: '투표 완료' },
      {
        name: 'cta_click',
        label: '투표 글에서 책 정보 링크 클릭',
        locations: [STORY_BOOK_CTA_LOCATION],
      },
    ],
  },
  {
    key: 'reading-stats',
    label: '독서량 글',
    events: [
      { name: 'blog_reading_stats_record_view', label: '책 기록 링크 노출' },
      {
        name: 'cta_click',
        label: '책 기록 링크 클릭',
        locations: ['blog_reading_stats_record'],
      },
    ],
  },
  {
    key: 'book-calendar',
    label: '책 달력',
    events: [
      { name: 'book_calendar_view', label: '책 달력 열림' },
      {
        name: 'cta_click',
        label: '예매하기·공식 페이지',
        locations: ['book_event_ticket', 'book_event_link'],
      },
      {
        name: 'cta_click',
        label: '포스터 클릭',
        locations: ['book_event_poster'],
      },
      {
        name: 'cta_click',
        label: '카카오톡 제보',
        locations: ['book_event_report'],
      },
      {
        name: 'cta_click',
        label: '/sentence 위 한 줄',
        locations: ['book_event_today_line'],
      },
    ],
  },
  {
    key: 'official-library',
    label: '공식 서재',
    events: [
      {
        name: 'cta_click',
        label: '둘러보기 안의 공식 서재 링크',
        locations: ['gnb_official_library'],
      },
      {
        name: 'cta_click',
        label: '책 이야기 → 공식 서재',
        locations: ['story_official_library'],
      },
      { name: 'official_taste_view', label: '취향 분석 전문 열림' },
      {
        name: 'cta_click',
        label: "취향 분석 '나도 분석받기'",
        locations: ['official_taste_cta'],
      },
    ],
  },
  {
    key: 'taste-test',
    label: '독서 성향 테스트',
    events: [
      {
        name: 'cta_click',
        label: "서재 '나는?' 버튼",
        locations: ['library_taste'],
      },
      { name: 'taste_test_start', label: '테스트 시작' },
      { name: 'taste_test_complete', label: '결과 받음' },
      { name: 'taste_test_save', label: '내 기록 저장 성공' },
      {
        name: 'cta_click',
        label: RENEWAL_CTA_LABELS.taste_test_add,
        locations: ['taste_test_add'],
      },
      {
        name: 'cta_click',
        label: '결과 → 가입 유도 (변경 전 회원 포함)',
        locations: ['taste_test_join'],
      },
    ],
  },
  {
    key: 'year-cheer',
    label: '연말 응원 카드',
    events: [
      {
        name: 'cta_click',
        label: '서재 입구 카드 클릭',
        locations: ['year_cheer_entry'],
      },
      { name: 'year_cheer_open', label: '선물 열기' },
      { name: 'year_cheer_rewrap', label: '다시 포장하기' },
      { name: 'year_cheer_signup_click', label: '친구 가입 클릭' },
    ],
  },
  {
    key: 'renewal',
    label: '홈·메뉴·서재 이동',
    events: [
      ...(
        [
          'home_cover_join',
          'home_cover_library',
          'home_cover_taste',
          'home_journal_join',
          'home_journal_next',
          'home_journal_taste',
          'home_bingo',
          'home_activities_join',
        ] as const
      ).map((key) => ({
        name: 'home_cta_view' as const,
        label: RENEWAL_CTA_LABELS[key] + ' 노출 (50% 이상)',
        locations: [key],
      })),
      ...RENEWAL_LOCATIONS.filter((key) => key !== 'taste_test_add').map(
        (key) => ({
          name: 'cta_click' as const,
          label: RENEWAL_CTA_LABELS[key],
          locations: [key],
        })
      ),
    ],
  },
  {
    key: 'home-history',
    label: '이전 홈 · 과거 기록',
    events: [
      { name: 'shelf_preview_view', label: '맛보기 히어로 노출' },
      {
        name: 'cta_click',
        label: '이전 히어로 배너',
        locations: ['hero_banner'],
      },
      { name: 'home_page_turn', label: '홈 책 넘김' },
      { name: 'home_book_jump', label: '목차·건너뛰기' },
      { name: 'home_sound_toggle', label: '넘김 소리' },
    ],
  },
  {
    key: 'home',
    label: '독서 궁합',
    events: [
      { name: 'chemistry_run', label: '독서 궁합 분석' },
      { name: 'chemistry_notify', label: '독서 궁합 알리기' },
    ],
  },
  {
    key: 'signup',
    label: '가입',
    events: [
      { name: 'shelf_preview_save', label: '맛보기 저장' },
      {
        name: 'cta_click',
        label: '가입 유도 버튼',
        locations: SIGNUP_CTA_LOCATIONS,
      },
      { name: 'login_start', label: '로그인 버튼 (체험 포함)' },
      { name: 'social_auth_start', label: '구글·카카오 로그인 시작' },
      { name: 'login_success', label: '소셜 인증 성공' },
      { name: 'login_existing', label: '성공 중 기존 회원 로그인' },
      { name: 'login_signup_pending', label: '성공 중 가입 절차로 이동' },
      { name: 'login_cancelled', label: '인증 취소·동의 거부' },
      { name: 'login_failed', label: '로그인 기술 오류' },
      { name: 'login_interrupted', label: '결과 미확인 · 뒤로 복귀' },
      { name: 'login_outcome_unknown', label: '결과 미확인 · 응답 미분류' },
      { name: 'onboarding_start', label: '가입 화면 진입' },
      { name: 'sign_up', label: '가입 완료 안내 도착' },
      { name: 'first_books_save', label: '첫 책 고름' },
    ],
  },
  {
    key: 'cta',
    label: '배너·버튼 클릭',
    events: [
      {
        name: 'cta_click',
        label: '외부 브라우저로 열기',
        locations: ['in_app_notice'],
      },
      {
        name: 'cta_click',
        label: '홈 띠지 배너',
        locations: ['cover_belt'],
      },
      {
        name: 'cta_click',
        label: '서재 독서 궁합 버튼',
        locations: ['library_chemi'],
      },
      {
        name: 'cta_click',
        label: '오늘의 문장 결과 버튼',
        locations: ['sentence_book', 'sentence_calendar'],
      },
      {
        name: 'cta_click',
        label: '책 이야기 내 기록',
        locations: ['blog_my_record'],
      },
      {
        name: 'cta_click',
        label: '책 상세 예스24 링크',
        locations: ['book_info_yes24_addon'],
      },
      {
        name: 'cta_click',
        label: '책 이야기 예스24 링크',
        locations: ['blog_yes24_addon'],
      },
      {
        name: 'cta_click',
        label: '회상·별점 카드',
        locations: ['recap_more', 'rating_nudge'],
      },
      { name: 'cta_click', label: '그 밖의 버튼', locations: 'rest' },
    ],
  },
  {
    key: 'books',
    label: '책·기록',
    events: [
      { name: 'book_add', label: '책 담기' },
      { name: 'book_complete', label: '완독 전환' },
      { name: 'book_barcode_scan', label: '바코드' },
      { name: 'book_import', label: '여러 권 담기' },
      { name: 'rating_nudge_save', label: '별점 남김' },
      { name: 'taste_analysis_run', label: '취향 분석' },
      { name: 'records_export', label: '기록 내려받기' },
      { name: 'quote_save', label: '문장 저장' },
      { name: 'review_save', label: '한 줄 독후감' },
      { name: 'book_search', label: '등록·편집 검색 완료 (0건 포함)' },
      { name: 'book_search_empty', label: '등록·편집 검색 중 0건' },
      {
        name: 'book_search_failed',
        label: '등록·편집 검색 오류 (부분 실패 포함)',
      },
      { name: 'book_search_select', label: '등록·편집 검색 결과 선택' },
      { name: 'catalog_search', label: '전체 도서 · 결과 있음 (자체·서점별)' },
      {
        name: 'catalog_search_empty',
        label: '전체 도서 · 결과 0건 (자체·서점별)',
      },
      {
        name: 'catalog_search_failed',
        label: '전체 도서 · 조회 오류 (자체·서점별)',
      },
      {
        name: 'catalog_search_select',
        label: '전체 도서 · 정보 열기 또는 서점 책 선택',
      },
    ],
  },
  {
    key: 'social',
    label: '소셜·리그',
    events: [
      { name: 'follow_add', label: '팔로우' },
      { name: 'follow_remove', label: '언팔로우' },
      { name: 'like_add', label: '좋아요' },
      { name: 'comment_post', label: '댓글' },
      { name: 'reader_search', label: '리더 검색' },
      { name: 'league_discover', label: '리그 비교 열기' },
      { name: 'league_nudge', label: '콕 찌르기' },
    ],
  },
  {
    key: 'return',
    label: '다시 오게',
    events: [
      { name: 'recap_view', label: '주간 회상' },
      { name: 'badge_earn', label: '배지 받음' },
      { name: 'push_enable', label: '알림 켜기' },
      { name: 'push_disable', label: '알림 끄기' },
      { name: 'notification_click', label: '앱 안 알림 클릭' },
      { name: 'notification_open', label: '폰 알림 눌러 열림' },
    ],
  },
  {
    key: 'spread',
    label: '공유·앱',
    events: [
      { name: 'share_click', label: '공유' },
      { name: 'install_guide_open', label: '설치 방법 열기' },
      { name: 'install_prompt', label: '설치 창 답함' },
      { name: 'app_open', label: '홈 화면 앱 열기' },
      { name: 'app_install', label: '앱 설치' },
    ],
  },
];

export const CATALOG_EVENTS = EVENT_GROUPS.flatMap((g) => g.events);
const CATALOG_NAMES = [...new Set(CATALOG_EVENTS.map((e) => e.name))];

/** 줄 id — 쪼갠 이벤트는 'cta_click:cover_belt' 처럼 첫 location 을 붙인다 */
const rowId = (e: CatalogEvent) =>
  e.locations === undefined
    ? e.name
    : `${e.name}:${e.locations === 'rest' ? 'rest' : e.locations[0]}`;

/** 화면 아래 작은 글씨 — 쪼갠 줄은 어떤 location 을 세는지 보여 준다 */
const rowCaption = (e: CatalogEvent) =>
  e.locations === undefined
    ? e.name
    : e.locations === 'rest'
      ? `${e.name} · 나머지`
      : `${e.name} · ${e.locations.join(', ')}`;

/** GA 한 줄(이름·location) → 어느 줄에 더할지. 목록에 없는 이벤트면 undefined */
const resolveRow = (name: string, location: string): string | undefined => {
  const same = CATALOG_EVENTS.filter((e) => e.name === name);
  const hit =
    same.find((e) => e.locations === undefined) ??
    same.find(
      (e) => Array.isArray(e.locations) && e.locations.includes(location)
    ) ??
    same.find((e) => e.locations === 'rest');
  return hit && rowId(hit);
};

const eventFilter = {
  filter: {
    fieldName: 'eventName',
    inListFilter: { values: CATALOG_NAMES },
  },
};

/** 이벤트 × 날짜별 횟수 */
export const toDailyEventsRequest = ({ from, to }: DateRange) => ({
  dateRanges: [{ startDate: from, endDate: to }],
  // location으로 버튼 노출과 클릭을 각각 분리한다.
  dimensions: [
    { name: 'eventName' },
    { name: 'date' },
    { name: 'customEvent:location' },
  ],
  metrics: [{ name: 'eventCount' }],
  dimensionFilter: eventFilter,
  limit: 25000,
});

/**
 * 이벤트 × 시간(오늘·어제) — 사람이 적어도 "몇 시에 무엇이 났나"가 보이는 칸.
 * GA 속성 시간대(한국)의 dateHour('YYYYMMDDHH')로 받는다.
 */
export const toHourlyEventsRequest = (today: string) => ({
  dateRanges: [{ startDate: addDays(today, -1), endDate: today }],
  dimensions: [
    { name: 'eventName' },
    { name: 'dateHour' },
    { name: 'customEvent:location' },
  ],
  metrics: [{ name: 'eventCount' }],
  dimensionFilter: eventFilter,
  limit: 5000,
});

/** 'YYYYMMDD' → 'YYYY-MM-DD' */
const toDateKey = (v: string) =>
  `${v.slice(0, 4)}-${v.slice(4, 6)}-${v.slice(6, 8)}`;

export type TimelineRow = {
  /** 줄 id(React key) — 보통 이벤트 이름, 쪼갠 줄은 'cta_click:cover_belt' */
  id: string;
  name: string;
  label: string;
  /** 이름 아래 작은 글씨 */
  caption: string;
  /** 칸마다 횟수 — 날짜 칸이면 days 순서, 시간 칸이면 [어제 0~23시, 오늘 0~23시] */
  counts: number[];
  total: number;
};

export type TimelineGroup = { key: string; label: string; rows: TimelineRow[] };

const toGroups = (counts: Map<string, number[]>, size: number) =>
  EVENT_GROUPS.map((g) => ({
    key: g.key,
    label: g.label,
    rows: g.events.map((e) => {
      const id = rowId(e);
      const c = counts.get(id) ?? Array<number>(size).fill(0);
      return {
        id,
        name: e.name,
        label: e.label,
        caption: rowCaption(e),
        counts: c,
        total: c.reduce((s, v) => s + v, 0),
      };
    }),
  }));

/** 날짜 칸 — 0건인 날도 칸을 깐다 */
export const parseDailyEvents = (
  rows: GaRow[] = [],
  days: string[]
): TimelineGroup[] => {
  const index = new Map(days.map((d, i) => [d, i]));
  const counts = new Map<string, number[]>();
  for (const r of rows) {
    const [name = '', date = '', location = ''] = (r.dimensionValues ?? []).map(
      (d) => d.value ?? ''
    );
    const i = index.get(toDateKey(date));
    const id = resolveRow(name, location);
    if (i === undefined || id === undefined) continue;
    const c = counts.get(id) ?? Array<number>(days.length).fill(0);
    c[i] += Number(r.metricValues?.[0]?.value ?? 0);
    counts.set(id, c);
  }
  return toGroups(counts, days.length);
};

/** 시간 칸 48개 — 앞 24칸 어제, 뒤 24칸 오늘 */
export const parseHourlyEvents = (
  rows: GaRow[] = [],
  today: string
): TimelineGroup[] => {
  const yesterday = addDays(today, -1);
  const counts = new Map<string, number[]>();
  for (const r of rows) {
    const [name = '', dateHour = '', location = ''] = (
      r.dimensionValues ?? []
    ).map((d) => d.value ?? '');
    const day = toDateKey(dateHour);
    const hour = Number(dateHour.slice(8, 10));
    const base = day === today ? 24 : day === yesterday ? 0 : -1;
    const id = resolveRow(name, location);
    if (base < 0 || !Number.isInteger(hour) || hour < 0 || hour > 23) continue;
    if (id === undefined) continue;
    const c = counts.get(id) ?? Array<number>(48).fill(0);
    c[base + hour] += Number(r.metricValues?.[0]?.value ?? 0);
    counts.set(id, c);
  }
  return toGroups(counts, 48);
};

/** 실시간(지난 30분) — 이벤트별 횟수. 목록에 있는 이벤트만, 많은 순 */
export const toRealtimeEventsRequest = () => ({
  dimensions: [{ name: 'eventName' }],
  metrics: [{ name: 'eventCount' }],
  dimensionFilter: eventFilter,
  limit: 20,
});

const SPLIT_EVENT_LABEL = '버튼·배너 클릭 (합계)';

export type RealtimeEventRow = { name: string; label: string; count: number };

export const parseRealtimeEvents = (rows: GaRow[] = []): RealtimeEventRow[] => {
  // 실시간은 location 없이 이름만 받는다 — 쪼갠 이벤트는 합친 이름으로
  const labels = new Map<string, string>(
    CATALOG_EVENTS.map((e) => [
      e.name,
      e.locations === undefined
        ? e.label
        : e.name === 'home_cta_view'
          ? '홈 주요 버튼 노출 (합계)'
          : SPLIT_EVENT_LABEL,
    ])
  );
  return rows
    .map((r) => {
      const name = r.dimensionValues?.[0]?.value ?? '';
      return {
        name,
        label: labels.get(name) ?? name,
        count: Number(r.metricValues?.[0]?.value ?? 0),
      };
    })
    .filter((r) => r.count > 0)
    .sort((a, b) => b.count - a.count);
};

/** 기간 안 이벤트별 횟수·사용자 합계 — 어드민 홈 기능별 카드의 GA 깔때기에 쓴다 */
export const toEventTotalsRequest = (range: DateRange, names: string[]) => ({
  dateRanges: [{ startDate: range.from, endDate: range.to }],
  dimensions: [{ name: 'eventName' }],
  metrics: [{ name: 'eventCount' }, { name: 'totalUsers' }],
  dimensionFilter: {
    filter: { fieldName: 'eventName', inListFilter: { values: names } },
  },
  limit: 50,
});

export type EventTotals = Record<string, { count: number; users: number }>;

/**
 * 한 이벤트를 location 별로 — 'share_click:sentence' 처럼 이름:location 열쇠로 센다(HJ 2026-11-30 M1).
 * 사람 수(totalUsers)는 location 줄마다 따로 세서 정확하다(여러 줄을 더하면 겹친 사람이 두 번 세진다 — 그래서
 * 이름별 합계 요청과 섞지 않고 따로 보낸다).
 */
export const toLocationTotalsRequest = (
  range: DateRange,
  event: string,
  locations: string[]
) => ({
  dateRanges: [{ startDate: range.from, endDate: range.to }],
  dimensions: [{ name: 'customEvent:location' }],
  metrics: [{ name: 'eventCount' }, { name: 'totalUsers' }],
  dimensionFilter: {
    andGroup: {
      expressions: [
        { filter: { fieldName: 'eventName', stringFilter: { value: event } } },
        {
          filter: {
            fieldName: 'customEvent:location',
            inListFilter: { values: locations },
          },
        },
      ],
    },
  },
  limit: 50,
});

/** GA 가 0건이라 빼먹은 location 도 0 으로 채운다 */
export const parseLocationTotals = (
  rows: GaRow[] = [],
  event: string,
  locations: string[]
): EventTotals => {
  const out: EventTotals = Object.fromEntries(
    locations.map((l) => [`${event}:${l}`, { count: 0, users: 0 }])
  );
  for (const r of rows) {
    const key = `${event}:${r.dimensionValues?.[0]?.value ?? ''}`;
    if (!(key in out)) continue;
    out[key] = {
      count: Number(r.metricValues?.[0]?.value ?? 0),
      users: Number(r.metricValues?.[1]?.value ?? 0),
    };
  }
  return out;
};

/** GA 가 0건이라 빼먹은 이벤트도 0 으로 채운다 */
export const parseEventTotals = (
  rows: GaRow[] = [],
  names: string[]
): EventTotals => {
  const out: EventTotals = Object.fromEntries(
    names.map((name) => [name, { count: 0, users: 0 }])
  );
  for (const r of rows) {
    const name = r.dimensionValues?.[0]?.value ?? '';
    if (!(name in out)) continue;
    out[name] = {
      count: Number(r.metricValues?.[0]?.value ?? 0),
      users: Number(r.metricValues?.[1]?.value ?? 0),
    };
  }
  return out;
};

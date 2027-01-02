import type { GaRow } from './ga4Reports';
import type { DateRange } from '@/shared/lib/admin/dateRange';
import type {
  CtaLocation,
  RENEWAL_LOCATIONS,
} from '@/shared/lib/analytics/trackEvent';

/**
 * 가입 유도 개편(2026-10-08~12) 효과 측정 — GA 이벤트를 깔때기 순서로 센다.
 *
 * 이름은 shared/lib/analytics/trackEvent.ts 의 AnalyticsEvent 와 같아야 한다.
 * 거기서 이름을 바꾸면 GA 에선 새 이벤트라 여기도 함께 바꾼다.
 *
 * 현재 기간과 바로 앞 같은 길이 기간을 한 요청(dateRanges 2개)으로 받는다 —
 * "개편 뒤 2주 vs 앞 2주"를 기간 선택 하나로 본다.
 */
export const FUNNEL_EVENTS = [
  { name: 'shelf_preview_view', label: '이전 홈 · 맛보기 히어로 봄' },
  { name: 'shelf_preview_pick', label: '맛보기에서 책 고름' },
  { name: 'shelf_preview_save', label: '맛보기 책장 저장' },
  { name: 'shelf_preview_goal', label: '맛보기 목표 저장 (0권)' },
  { name: 'cta_click', label: 'CTA 클릭 (버튼·배너 전체)' },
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
  { name: 'shelf_preview_claim', label: '맛보기 책 서재에 담김' },
  {
    name: 'shelf_preview_decline',
    label: '맛보기 책 담기 거절 (공용 PC 확인)',
  },
  { name: 'book_add', label: '책 담기' },
  { name: 'book_complete', label: '완독 전환' },
] as const;

export type FunnelEventName = (typeof FUNNEL_EVENTS)[number]['name'];

const CURRENT = 'current';
const PREVIOUS = 'previous';
const SELECTED = 'selected';

const dateRanges = (range: DateRange, prev: DateRange) => [
  { startDate: range.from, endDate: range.to, name: CURRENT },
  { startDate: prev.from, endDate: prev.to, name: PREVIOUS },
];

/** 이벤트별 횟수·사용자 */
export const toEventsRequest = (range: DateRange, prev: DateRange) => ({
  dateRanges: dateRanges(range, prev),
  dimensions: [{ name: 'eventName' }],
  metrics: [{ name: 'eventCount' }, { name: 'totalUsers' }],
  dimensionFilter: {
    filter: {
      fieldName: 'eventName',
      inListFilter: { values: FUNNEL_EVENTS.map((e) => e.name) },
    },
  },
  limit: 50,
});

/**
 * CTA 위치별 클릭 — trackEvent('cta_click', { location }) 의 location.
 * ⚠️ GA 관리 > 맞춤 정의 에 이벤트 범위 측정기준 `location` 이 등록돼 있어야 받을 수 있다.
 * 없으면 GA 가 400 을 주므로, 다른 보고서와 묶지 않고 따로 보낸다.
 */
export const toCtaLocationRequest = (
  range: DateRange,
  prev: DateRange,
  selected: DateRange
) => ({
  dateRanges: [
    ...dateRanges(range, prev),
    ...(range.to === selected.to
      ? []
      : [{ startDate: selected.from, endDate: selected.to, name: SELECTED }]),
  ],
  dimensions: [{ name: 'customEvent:location' }],
  metrics: [{ name: 'eventCount' }],
  dimensionFilter: {
    filter: {
      fieldName: 'eventName',
      stringFilter: { value: 'cta_click' },
    },
  },
  limit: 1000,
});

export type PeriodPair = { current: number; previous: number };

export type EventRow = {
  name: string;
  label: string;
  count: PeriodPair;
  users: PeriodPair;
};

/**
 * dateRanges 를 2개 주면 GA 는 마지막 차원으로 'dateRange'(= 위에서 준 name)를 붙여 돌려준다.
 * 그 열로 현재/이전을 가른다.
 */
const splitByRange = (
  rows: GaRow[] = [],
  metricCount: number
): Map<string, { current: number[]; previous: number[] }> => {
  const out = new Map<string, { current: number[]; previous: number[] }>();
  for (const r of rows) {
    const dims = (r.dimensionValues ?? []).map((d) => d.value ?? '');
    const key = dims[0] ?? '';
    const which = dims.at(-1) === PREVIOUS ? 'previous' : 'current';
    const values = (r.metricValues ?? []).map((m) => Number(m.value ?? 0));
    let entry = out.get(key);
    if (!entry) {
      entry = {
        current: Array(metricCount).fill(0),
        previous: Array(metricCount).fill(0),
      };
      out.set(key, entry);
    }
    entry[which] = values;
  }
  return out;
};

/** 이벤트 응답 → 깔때기 순서의 행. GA 가 0건이라 빼먹은 이벤트도 0 으로 남긴다 */
export const parseEvents = (rows?: GaRow[]): EventRow[] => {
  const byName = splitByRange(rows, 2);
  return FUNNEL_EVENTS.map(({ name, label }) => {
    const e = byName.get(name);
    return {
      name,
      label,
      count: { current: e?.current[0] ?? 0, previous: e?.previous[0] ?? 0 },
      users: { current: e?.current[1] ?? 0, previous: e?.previous[1] ?? 0 },
    };
  });
};

export type CtaLocationRow = { location: string; count: PeriodPair };

const LOGIN_PROMPTS = [
  ['home_cover_join', '홈 표지 · 내 서재 만들기'],
  ['home_journal_join', '홈 독서 기록 · 서재 만들기'],
  ['home_activities_join', '홈 활동 · 서재 만들기'],
  ['library_bottom', '공개 서재 · 내 책장 만들기'],
  ['official_library_sticky', '공식 서재 · 나도 이런 서재 만들기'],
  ['sentence_join', '오늘의 문장 · 가입하고 모으기'],
  ['typing_progress_login', '온라인 필사 · 진행 저장 로그인'],
  ['typing_rank_login', '온라인 필사 · 랭킹 로그인'],
  ['compatibility_guest_login', '독서 궁합 · 비회원 로그인'],
] as const satisfies readonly (readonly [CtaLocation, string])[];

export const RENEWAL_CTA_LABELS = {
  home_cover_join: '홈 표지 · 내 서재 만들기',
  home_cover_library: '홈 표지 · 내 서재 가기',
  home_cover_room: '홈 펼침 · 내 방',
  home_cover_official: '홈 펼침 · 공식 방',
  home_cover_taste: '홈 표지 · 성향 테스트',
  home_cover_open: '홈 표지 · 책 펼치기',
  home_sentence: '홈 표지 · 오늘의 문장',
  home_about: '홈 표지 · 서비스 소개',
  home_journal_join: '홈 독서 기록 · 서재 만들기',
  home_journal_next: '홈 독서 기록 · 다음 행동',
  home_activities_join: '홈 활동 · 서재 만들기',
  home_journal_taste: '홈 본문 · 성향 테스트',
  home_story_list: '홈 · 책 이야기 목록',
  home_story: '홈 · 책 이야기 글',
  home_official: '홈 · 공식 서재',
  home_bingo: '홈 · 독서 빙고',
  home_wishlist_bingo: '홈 · 내 책으로 빙고',
  home_calendar: '홈 · 책 달력',
  home_first_book: '홈 · 첫 책 등록',
  taste_test_add: '성향 결과 · 회원 책 등록',
  desktop_discover: '상단 · 둘러보기',
  desktop_official: '상단 · 공식 서재',
  desktop_library: '상단 · 내 서재',
  desktop_add: '상단 · 책 등록',
  desktop_blog: '상단 · 책 이야기',
  desktop_catalog: '상단 · 전체 도서',
  mobile_discover: '하단 · 둘러보기',
  mobile_official: '하단 · 공식 서재',
  mobile_library: '하단 · 내 서재',
  mobile_add: '하단 · 책 등록',
  mobile_blog: '하단 · 책 이야기',
  mobile_catalog: '하단 · 전체 도서',
  own_shelf: '내 서재 · 책장',
  own_stats: '내 서재 · 독서 통계',
  own_taste: '내 서재 · 취향 분석',
  own_notes: '내 서재 · 문장 노트',
  own_recommendations: '내 서재 · 추천',
  public_shelf: '공개 서재 · 책장',
  public_stats: '공개 서재 · 독서 통계',
  public_recommendations: '공개 서재 · 추천',
} satisfies Record<(typeof RENEWAL_LOCATIONS)[number], string>;

const OTHER_CTA_LABELS: Readonly<Record<string, string>> = {
  ...RENEWAL_CTA_LABELS,
  rating_nudge: '별점 남기기',
  cover_belt: '홈 표지 띠지 배너',
  hero_banner: '이전 홈 · 히어로 배너',
  gnb_official_library: '둘러보기 · 공식 서재 열기',
  taste_test_join: '성향 결과 · 가입 유도 (변경 전 회원 포함)',
  year_cheer_entry: '연말 응원 카드 열기',
  in_app_notice: '외부 브라우저로 열기',
  library_chemi: '공개 서재에서 독서 궁합 열기',
  library_taste: '공개 서재에서 성향 테스트 열기',
  sentence_book: '오늘의 문장에서 책 열기',
  sentence_calendar: '오늘의 문장에서 내 달력 열기',
  blog_my_record: '책 이야기에서 내 기록 열기',
  book_info_yes24_addon: '책 정보에서 예스24 열기',
  blog_yes24_addon: '책 이야기에서 예스24 열기',
  recap_more: '독서 회상 더 보기',
  book_event_ticket: '책 달력 예매하기',
  book_event_link: '책 달력 공식 페이지 열기',
  book_event_poster: '책 달력 포스터 열기',
  book_event_report: '책 달력 제보하기',
  book_event_today_line: '오늘의 문장에서 책 달력 열기',
  story_official_library: '책 이야기에서 공식 서재 열기',
  official_taste_cta: '공식 서재에서 나도 분석받기',
};

export const ctaLocationLabel = (location: string): string =>
  LOGIN_PROMPTS.find(([key]) => key === location)?.[1] ??
  (Object.hasOwn(OTHER_CTA_LABELS, location)
    ? OTHER_CTA_LABELS[location]
    : location);

export const toLoginPromptClicks = (rows: CtaLocationRow[]) =>
  rows.flatMap(({ location, count }) => {
    const prompt = LOGIN_PROMPTS.find(([key]) => key === location);
    return prompt && count.current > 0
      ? [{ location, label: prompt[1], count: count.current }]
      : [];
  });

export const parseCtaLocations = (
  rows: GaRow[],
  selected = false
): CtaLocationRow[] =>
  [
    ...splitByRange(
      rows.filter((row) => {
        const name = row.dimensionValues?.at(-1)?.value;
        return selected ? name === SELECTED : name !== SELECTED;
      }),
      1
    ).entries(),
  ]
    .map(([location, v]) => ({
      location:
        location === '(not set)' || location === '' ? '(알 수 없음)' : location,
      count: { current: v.current[0] ?? 0, previous: v.previous[0] ?? 0 },
    }))
    .sort((a, b) => b.count.current - a.count.current);

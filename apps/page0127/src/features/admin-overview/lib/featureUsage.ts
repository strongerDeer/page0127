import { bucketByDay, type TrendPoint } from './trend';

import type { DateRange } from '@/shared/lib/admin/dateRange';
import type {
  AnalyticsEvent,
  ShareLocation,
} from '@/shared/lib/analytics/trackEvent';

/**
 * 깔때기 한 단계. location 이 있으면 그 이벤트 중 그 location 만 센다
 * (share_click 은 공유 버튼 11곳이 한 이벤트 — 'sentence'·'typing_result' 처럼 골라 센다, HJ 2026-11-30 M1).
 */
export type FeatureStep = {
  name: AnalyticsEvent;
  label: string;
  location?: ShareLocation;
};

/** GA 합계 표의 열쇠 — 이름 하나거나 'share_click:sentence' */
export const stepKey = (s: FeatureStep) =>
  s.location ? `${s.name}:${s.location}` : s.name;

/**
 * 어드민 홈 '새 기능은 잘 쓰이나?' — 기능마다 GA 깔때기 단계(HJ 2026-11-26 B안).
 * GA 는 비회원까지 세지만 광고 차단은 빠지고, DB 는 정확하지만 회원(필사는 랭킹 이름)만 남는다.
 * 그래서 카드 하나에 둘을 나란히 둔다.
 */
export const SENTENCE_STEPS: FeatureStep[] = [
  { name: 'daily_sentence_draw', label: '뽑기' },
  { name: 'daily_sentence_copy', label: '문장 복사' },
  { name: 'share_click', label: '공유', location: 'sentence' },
];

export const TYPING_STEPS: FeatureStep[] = [
  { name: 'typing_start', label: '필사 시작' },
  { name: 'typing_page_complete', label: '쪽 완료' },
  { name: 'typing_chapter_complete', label: '장 완료' },
  { name: 'typing_rank_join', label: '랭킹 등록' },
  { name: 'share_click', label: '결과 공유', location: 'typing_result' },
];

const FEATURE_STEPS = [...SENTENCE_STEPS, ...TYPING_STEPS];

/** location 없이 이름으로 세는 이벤트 */
export const FEATURE_EVENT_NAMES: AnalyticsEvent[] = FEATURE_STEPS.filter(
  (s) => !s.location
).map((s) => s.name);

/** share_click 중 location 별로 세는 것 */
export const FEATURE_SHARE_LOCATIONS: ShareLocation[] = FEATURE_STEPS.flatMap(
  (s) => (s.location ? [s.location] : [])
);

export type SentenceUsage = {
  /** 회원 뽑기 수(DB, 하루 한 사람 한 번) */
  draws: number;
  /** 뽑은 회원 수 */
  drawers: number;
  daily: TrendPoint[];
};

export type TypingUsage = {
  /** 회원이 새로 쓴 쪽 수(DB first_completed_at — 다시 쓴 쪽은 세지 않는다) */
  newPages: number;
  /** 쪽을 쓴 회원 수 */
  writers: number;
  daily: TrendPoint[];
  /** 비회원 랭킹에 새로 올라온 기록(쪽) 수와 사람(브라우저) 수 */
  guestScores: number;
  guestWriters: number;
  /** 지금 순위 참여를 켠 회원(기간과 무관한 누적) */
  rankOptIn: number;
  /** 작품별(어린 왕자·크리스마스 캐럴, 2026-12-01) — 기간 안에 기록이 있는 작품만 */
  byWork: TypingWorkUsage[];
};

export type TypingWorkUsage = {
  work: string;
  label: string;
  newPages: number;
  writers: number;
  guestScores: number;
};

/** DB work 값 → 어드민에 보일 이름. 모르는 값은 그대로 */
const WORK_LABELS: Record<string, string> = {
  'little-prince': '어린 왕자',
  'christmas-carol-en': '크리스마스 캐럴 · 영어',
  'christmas-carol-ko': '크리스마스 캐럴 · 한글',
};
const WORK_ORDER = Object.keys(WORK_LABELS);

const distinct = <T>(items: T[]) => new Set(items).size;

export const summarizeSentence = (
  rows: { user_id: string; draw_date: string }[],
  range: DateRange
): SentenceUsage => ({
  draws: rows.length,
  drawers: distinct(rows.map((r) => r.user_id)),
  daily: bucketByDay(
    rows.map((r) => r.draw_date),
    range
  ),
});

const summarizeByWork = (
  pages: { user_id: string; work?: string }[],
  guests: { guest_id: string; work?: string }[]
): TypingWorkUsage[] => {
  const works = new Set(
    [...pages, ...guests].map((r) => r.work).filter((w): w is string => !!w)
  );
  const rank = (w: string) =>
    WORK_ORDER.includes(w) ? WORK_ORDER.indexOf(w) : WORK_ORDER.length;
  return [...works]
    .sort((a, b) => rank(a) - rank(b))
    .map((work) => {
      const mine = pages.filter((p) => p.work === work);
      return {
        work,
        label: WORK_LABELS[work] ?? work,
        newPages: mine.length,
        writers: distinct(mine.map((p) => p.user_id)),
        guestScores: guests.filter((g) => g.work === work).length,
      };
    });
};

export const summarizeTyping = (
  pages: { user_id: string; dateKey: string; work?: string }[],
  guests: { guest_id: string; work?: string }[],
  rankOptIn: number,
  range: DateRange
): TypingUsage => ({
  byWork: summarizeByWork(pages, guests),
  newPages: pages.length,
  writers: distinct(pages.map((p) => p.user_id)),
  daily: bucketByDay(
    pages.map((p) => p.dateKey),
    range
  ),
  guestScores: guests.length,
  guestWriters: distinct(guests.map((g) => g.guest_id)),
  rankOptIn,
});

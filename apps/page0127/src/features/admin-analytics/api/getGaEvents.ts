import { fetchAll } from '@/shared/api/fetchAll';
import { createAdminClient } from '@/shared/config/supabase/admin';
import { assertAdmin } from '@/shared/lib/admin/assertAdmin';
import {
  comparableRange,
  type DateRange,
  previousRange,
  toUtcBounds,
} from '@/shared/lib/admin/dateRange';
import {
  getAdminUserIds,
  toInFilter,
} from '@/shared/lib/admin/getAdminUserIds';
import {
  getCachedGoogleAccessToken,
  missingGoogleConfig,
} from '@/shared/lib/google/serviceAccount';

import { cacheGaResult } from '../lib/gaCache';
import {
  type CtaLocationRow,
  type EventRow,
  parseCtaLocations,
  parseEvents,
  type PeriodPair,
  toCtaLocationRequest,
  toEventsRequest,
} from '../lib/gaEvents';
import { fetchWithGaRetry } from '../lib/gaRetry';
import {
  type CompletedProfile,
  type SavedBook,
  type SignupProgress,
  signupProgress,
} from '../lib/signupProgress';

import type { GaRow } from '../lib/ga4Reports';

const GA_SCOPE = 'https://www.googleapis.com/auth/analytics.readonly';

export type GaEventsResult =
  | {
      status: 'ok';
      /** 깔때기의 "이번" 기간 — 오늘(집계 중)을 뺀 끝난 날들. 오늘 하루만이면 오늘 */
      current: DateRange;
      previous: DateRange;
      /** false = 오늘 하루만이라 앞 기간과 견줄 수 없음(증감 숨김) */
      comparable: boolean;
      events: EventRow[];
      /** null = GA 에 location 맞춤 측정기준이 없어 못 받음 */
      ctaLocations: CtaLocationRow[] | null;
      selectedCtaLocations: CtaLocationRow[] | null;
      /** DB 가입(프로필 생성) 수 — GA sign_up 과 나란히 본다. null = 조회 실패 */
      dbSignups: PeriodPair | null;
      progress: { current: SignupProgress; previous: SignupProgress } | null;
    }
  | { status: 'unconfigured'; missing: string[] }
  | { status: 'error'; message: string };

const runReport = async (
  propertyId: string,
  token: string,
  body: unknown
): Promise<GaRow[]> => {
  // 429(동시 요청 한도)는 잠깐 뒤 다시 보내면 풀린다 — gaRetry 참고
  const res = await fetchWithGaRetry(() =>
    fetch(
      `https://analyticsdata.googleapis.com/v1beta/properties/${propertyId}:runReport`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
        cache: 'no-store',
      }
    )
  );
  if (!res.ok) {
    throw new Error(`GA4 조회 실패 (${res.status}): ${await res.text()}`);
  }
  const json = (await res.json()) as { rows?: GaRow[] };
  return json.rows ?? [];
};

/** 기간 안 프로필 생성 수 (운영자 제외) */
const countSignups = async (
  range: DateRange,
  adminIds: string[]
): Promise<number | null> => {
  const { gte, lt } = toUtcBounds(range);
  let q = createAdminClient()
    .from('profiles')
    .select('id', { count: 'exact', head: true })
    .eq('is_demo', false)
    .eq('is_test', false)
    .gte('created_at', gte)
    .lt('created_at', lt);
  if (adminIds.length > 0) q = q.not('id', 'in', toInFilter(adminIds));
  const { count, error } = await q;
  if (error) {
    console.error('[admin] 가입 수 조회 실패:', error.message);
    return null;
  }
  return count ?? 0;
};

// 두 기간을 한 번에 읽고 계정별 대조는 서버 메모리에서만 한다.
// 서재에 저장된 모든 상태(읽고 싶어요 포함)가 대상. 책 이름이나 내용은 읽지 않는다.
async function readProgress(
  current: DateRange,
  previous: DateRange,
  excluded: string[]
) {
  const db = createAdminClient();
  const end = toUtcBounds(current).lt;
  const profiles = await fetchAll<CompletedProfile>((from, to) => {
    let q = db
      .from('profiles')
      .select('id, onboarded_at')
      .eq('is_demo', false)
      .eq('is_test', false)
      .gte('onboarded_at', toUtcBounds(previous).gte)
      .lt('onboarded_at', end);
    if (excluded.length) q = q.not('id', 'in', toInFilter(excluded));
    return q.order('onboarded_at').order('id').range(from, to);
  }, 'analytics-completed');
  if (!profiles) return null;
  const books: SavedBook[] = [];
  let failed = false;
  for (let i = 0; i < profiles.length; i += 100) {
    const ids = profiles.slice(i, i + 100).map((p) => p.id);
    const batch = await fetchAll<SavedBook>(
      (from, to) =>
        db
          .from('books')
          .select('user_id, created_at')
          .in('user_id', ids)
          .lt('created_at', end)
          .order('created_at')
          .order('id')
          .range(from, to),
      'analytics-first-books'
    );
    if (!batch) {
      failed = true;
      break;
    }
    books.push(...batch);
  }
  return {
    current: signupProgress(profiles, failed ? null : books, current),
    previous: signupProgress(profiles, failed ? null : books, previous),
  };
}

/**
 * 가입 유도 이벤트 깔때기 + CTA 위치 + DB 가입 수. 현재 기간과 바로 앞 같은 길이 기간을 함께 본다.
 * CTA 위치는 맞춤 측정기준이 없으면 실패하므로 따로 보내고, 실패해도 나머지는 보여 준다.
 */
async function loadGaEvents(range: DateRange): Promise<GaEventsResult> {
  const propertyId = process.env.GA4_PROPERTY_ID;
  const missing = missingGoogleConfig(propertyId ? [] : ['GA4_PROPERTY_ID']);
  if (!propertyId || missing.length > 0)
    return { status: 'unconfigured', missing };

  // 깔때기는 "이번 vs 앞 기간" 표라 끝난 날끼리 견준다 — 오늘이 들면 어제까지로 자른다.
  // 오늘 하루만 고르면 오늘 숫자를 그대로 보여 주고 증감만 숨긴다
  const comparable = comparableRange(range);
  const current = comparable ?? range;
  const previous = previousRange(current);
  try {
    // 서로 기다릴 이유가 없다 — 토큰 발급과 운영자 id 조회를 함께 보낸다
    const [token, adminIds] = await Promise.all([
      getCachedGoogleAccessToken([GA_SCOPE]),
      getAdminUserIds({ strict: true }).catch(() => null),
    ]);
    const [eventRows, ctaRows, curSignups, prevSignups, progress] =
      await Promise.all([
        runReport(propertyId, token, toEventsRequest(current, previous)),
        runReport(
          propertyId,
          token,
          toCtaLocationRequest(current, previous, range)
        ).catch((e: unknown) => {
          console.error(
            '[admin] CTA 위치 조회 실패(맞춤 측정기준 location 확인):',
            e instanceof Error ? e.message : e
          );
          return null;
        }),
        adminIds && countSignups(current, adminIds).catch(() => null),
        adminIds && countSignups(previous, adminIds).catch(() => null),
        adminIds && readProgress(current, previous, adminIds).catch(() => null),
      ]);
    return {
      status: 'ok',
      current,
      previous,
      comparable: comparable !== null,
      progress,
      events: parseEvents(eventRows),
      ctaLocations: ctaRows ? parseCtaLocations(ctaRows) : null,
      selectedCtaLocations: ctaRows
        ? parseCtaLocations(ctaRows, current.to !== range.to)
        : null,
      dbSignups:
        curSignups === null || prevSignups === null
          ? null
          : { current: curSignups, previous: prevSignups },
    };
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    console.error('[admin] GA4 이벤트 조회 실패:', message);
    return { status: 'error', message };
  }
}

// 같은 기간은 10분 동안 GA 를 다시 부르지 않는다('ok' 만 저장) — lib/gaCache.ts
const cached = cacheGaResult(loadGaEvents, 'ga-events-signup-progress-v3');

/** 가입 유도 이벤트 깔때기 — 관리자만. 실제 조회는 loadGaEvents */
export async function getGaEvents(range: DateRange): Promise<GaEventsResult> {
  // 관리자 확인은 캐시 밖에서 — 캐시 안에서는 쿠키를 못 읽는다
  await assertAdmin();
  return cached(range);
}

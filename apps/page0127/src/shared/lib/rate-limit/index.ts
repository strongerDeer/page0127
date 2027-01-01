import { NextRequest, NextResponse } from 'next/server';

import { createAdminClient } from '@/shared/config/supabase/admin';

import type { AuthUser } from '@/shared/lib/auth/getVerifiedUser';

// AI(Claude)를 호출하는 라우트 — 호출 자체가 비싸고 UI에도 재시도 유도가 없어 가장 엄격하게 제한
const STRICT_PATHS = [
  '/api/taste-analysis/analyze',
  '/api/compatibility/analyze',
  '/api/quotes/connect',
];

// 도서 공급자 API(일일 호출 한도 있음)를 호출하지만, 검색창 입력마다(debounce 400ms) 자동 호출되는
// 라이브 검색이라 strict(5회/분)로 묶으면 정상 사용자도 오타 수정 몇 번에 429를 본다.
// strict보다 여유 있게, standard보다는 낮게 별도 등급을 둔다.
const SEARCH_PATHS = ['/api/books/search'];

// 일괄 등록 — 요청 한 번이 공급자를 최대 20번(매칭)·100번(등록) 부른다. 정상 사용은
// 100권 기준 매칭 5번 + 등록 1번이라 분당 10회면 넉넉하고, 그 이상은 일 20,000건 한도를 태운다.
const IMPORT_PATHS = ['/api/books/import/match', '/api/books/import'];

// 자체 RUM 비콘 — 페이지 이동마다 자동 발사되므로 사람이 누르는 API와 성격이 다르다.
// standard(60회/분)를 함께 쓰게 두면 비콘이 예산을 먹어 **정작 사용자의 진짜 API 호출이
// 429를 맞는다**. 등급을 따로 둬 카운터를 분리한다(등급이 식별자 앞에 붙는다 — 아래 참고).
const BEACON_PATHS = ['/api/rum'];

const STRICT_LIMIT = 5;
const SEARCH_LIMIT = 20;
const IMPORT_LIMIT = 10;
const STANDARD_LIMIT = 60;
const BEACON_LIMIT = 120;
const WINDOW_MS = 60_000; // 1분
// 모든 API 앞에서 실행되는 검사이므로 DB 지연을 오래 기다리지 않는다.
const RATE_LIMIT_TIMEOUT_MS = 1_000;

// Vercel Cron이 호출하는 라우트 — CRON_SECRET으로 이미 보호되는 서버 간 호출이라 제외
const EXCLUDED_PREFIXES = ['/api/cron'];

type Tier = 'strict' | 'search' | 'import' | 'beacon' | 'standard';

const TIER_LIMITS: Record<Tier, number> = {
  strict: STRICT_LIMIT,
  search: SEARCH_LIMIT,
  import: IMPORT_LIMIT,
  beacon: BEACON_LIMIT,
  standard: STANDARD_LIMIT,
};

/** 요청 경로의 등급을 고른다. null이면 이 경로는 레이트 리밋 대상이 아니다. */
function getTier(pathname: string): Tier | null {
  if (EXCLUDED_PREFIXES.some((prefix) => pathname.startsWith(prefix))) {
    return null;
  }
  if (STRICT_PATHS.includes(pathname)) return 'strict';
  if (SEARCH_PATHS.includes(pathname)) return 'search';
  if (IMPORT_PATHS.includes(pathname)) return 'import';
  if (BEACON_PATHS.includes(pathname)) return 'beacon';
  return 'standard';
}

/**
 * 로그인 사용자는 user.id로, 비로그인 사용자는 IP로 요청 횟수를 센다.
 * Vercel은 프록시를 거친 요청에 x-forwarded-for 헤더를 자동으로 붙여준다.
 *
 * 등급(tier)을 식별자 앞에 붙이는 이유:
 * 등급을 안 붙이면 strict(5회)·search(20회)·standard(60회) 라우트가 같은 카운터를
 * 공유하게 되어, 한 등급을 몇 번 쓰기만 해도 다른 등급 예산이 같이 줄어든다.
 * 등급별로 완전히 독립된 카운터를 쓰기 위해 붙인다.
 */
function getIdentifier(
  request: NextRequest,
  user: AuthUser | null,
  tier: Tier
): string {
  const base = user
    ? `user:${user.id}`
    : `ip:${request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown'}`;
  return `${tier}:${base}`;
}

/**
 * /api/* 요청에 레이트 리밋을 적용한다.
 * 제한을 넘으면 429 응답을, 통과하거나 적용 대상이 아니면 null을 반환한다.
 * increment_rate_limit RPC가 실패하거나 1초를 넘겨도 요청은 막지 않는다 — fail-open.
 *
 * RPC는 service_role(admin)로만 호출한다. anon 키로 직접 호출해 카운터를 조작하는 것을
 * 막기 위해 함수의 EXECUTE 권한을 service_role에만 부여했기 때문이다.
 * (proxy는 서버에서 실행되므로 service_role 키가 브라우저로 노출되지 않는다.)
 */
export async function checkApiRateLimit(
  request: NextRequest,
  user: AuthUser | null
): Promise<NextResponse | null> {
  const { pathname } = request.nextUrl;
  const tier = getTier(pathname);

  if (tier === null) {
    return null;
  }

  const limit = TIER_LIMITS[tier];

  // 응답의 Retry-After 계산용으로만 현재 1분 구간의 시작 시각을 구한다.
  // (실제 카운팅 윈도우는 DB 함수 안에서 now() 기준으로 계산된다)
  const windowStartMs = Math.floor(Date.now() / WINDOW_MS) * WINDOW_MS;

  const controller = new AbortController();
  const timer = setTimeout(
    () =>
      controller.abort(
        new DOMException('레이트 리밋 검사 시간 초과 (1000ms)', 'AbortError')
      ),
    RATE_LIMIT_TIMEOUT_MS
  );

  try {
    const identifier = getIdentifier(request, user, tier);
    const admin = createAdminClient();
    const { data: count, error } = await admin
      .rpc('increment_rate_limit', { p_identifier: identifier })
      // 실제 HTTP 요청을 취소한다. 재시도로 대기 시간이 늘거나 카운터가 중복 증가하지 않게 한다.
      .abortSignal(controller.signal)
      .retry(false);

    if (error) {
      throw error;
    }

    if ((count as number) > limit) {
      const retryAfterSeconds = Math.max(
        1,
        Math.ceil((windowStartMs + WINDOW_MS - Date.now()) / 1000)
      );
      return NextResponse.json(
        { error: '요청이 너무 잦아요. 잠시 후 다시 시도해주세요.' },
        {
          status: 429,
          headers: { 'Retry-After': String(retryAfterSeconds) },
        }
      );
    }
  } catch (error) {
    // 1초 시간 초과는 "DB가 잠깐 느렸다"는 예상한 상황이고, fail-open 이라 사용자 영향도 없다.
    // console.error 로 찍으면 Sentry(captureConsoleIntegration, error 레벨만 수집)가 이슈로 올리고
    // 카카오 알림까지 가서, 진짜 장애 알림이 묻힌다(알림 피로). 그래서 시간 초과만 warn 으로 낮춘다.
    // 판별은 에러 문구가 아니라 우리가 건 signal 로 한다 — SDK가 에러를 감싸는 모양이 바뀌어도 안전하다.
    // 522 같은 연결 실패·DB 오류는 진짜 이상 신호라 그대로 error 로 남긴다.
    if (controller.signal.aborted) {
      console.warn('레이트 리밋 체크 시간 초과 (요청은 통과시킴):', error);
    } else {
      console.error('레이트 리밋 체크 실패 (요청은 통과시킴):', error);
    }
  } finally {
    clearTimeout(timer);
  }

  return null;
}

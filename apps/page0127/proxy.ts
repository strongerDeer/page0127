import { type NextRequest, NextResponse } from 'next/server';

import { updateSession } from '@/shared/config/supabase/middleware';
import { copyAuthResponse } from '@/shared/config/supabase/response';
import {
  buildFirstTouch,
  FIRST_TOUCH_COOKIE,
  FIRST_TOUCH_MAX_AGE_SEC,
  serializeFirstTouch,
  shouldRecordFirstTouch,
} from '@/shared/lib/attribution/firstTouch';
import { hasAuthCookie } from '@/shared/lib/auth/hasAuthCookie';
import {
  PUBLIC_RENDER_PREFIX,
  publicCalendarRenderPath,
  publicHomeRenderPath,
} from '@/shared/lib/cache/publicRenderPaths';
import {
  DEMO_READ_ONLY_CODE,
  DEMO_READ_ONLY_MESSAGE,
  isDemoBlockedRequest,
  isDemoUser,
} from '@/shared/lib/demo/demoAccount';
import {
  HERO_VARIANT_COOKIE,
  HERO_VARIANT_MAX_AGE_SEC,
  HOME_ENTRY_PARAM,
  isHeroAbOn,
  pickHeroVariant,
  shouldAssignHeroVariant,
} from '@/shared/lib/experiment/heroVariant';
import { checkApiRateLimit } from '@/shared/lib/rate-limit';

/**
 * Next.js Proxy (구 Middleware)
 *
 * 학습 포인트:
 * - Next.js 16부터 `middleware` 파일 규칙은 `proxy`로 이름이 바뀌었다.
 *   (Express.js의 middleware와 혼동을 피하고, "앱 앞단의 네트워크 경계"라는
 *    역할을 더 분명히 하려는 의도)
 * - 파일명(proxy.ts)과 export 함수명(proxy)만 바뀔 뿐, 동작·시그니처는 동일하다.
 * - 모든 라우팅 전에 실행되는 함수
 * - 인증 상태 확인 후 리디렉션 처리
 * - /api/* 요청은 인증 처리 후 레이트 리밋 체크를 추가로 거친다
 * - matcher로 실행할 경로 지정 (성능 최적화)
 */
export async function proxy(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl;
  // 내부 렌더 경로는 공개 주소의 rewrite로만 제공한다.
  if (
    pathname === PUBLIC_RENDER_PREFIX ||
    pathname.startsWith(PUBLIC_RENDER_PREFIX + '/')
  )
    return new NextResponse(null, { status: 404 });

  const cookieNames = request.cookies.getAll().map(({ name }) => name);
  // 홈 히어로 A/B — 홈에 처음 온 비로그인 방문자에게 그룹을 정한다(shared/lib/experiment/heroVariant)
  const abOn = isHeroAbOn(process.env.HERO_AB);
  const currentVariant = request.cookies.get(HERO_VARIANT_COOKIE)?.value;
  const assignedVariant = shouldAssignHeroVariant({
    abOn,
    pathname: request.nextUrl.pathname,
    entry: request.nextUrl.searchParams.get(HOME_ENTRY_PARAM),
    cookieNames,
    current: currentVariant,
  })
    ? pickHeroVariant()
    : null;
  // updateSession 이 응답을 만들 때 요청 쿠키를 그대로 넘긴다 → 그 전에 요청에도 넣어야
  // 같은 요청의 홈이 이 그룹으로 그려진다(응답 쿠키만 심으면 다음 요청부터 보인다)
  if (assignedVariant) {
    request.cookies.set(HERO_VARIANT_COOKIE, assignedVariant);
  }

  const anonymousRead =
    (request.method === 'GET' || request.method === 'HEAD') &&
    !assignedVariant &&
    !request.headers.has('authorization') &&
    !hasAuthCookie(cookieNames) &&
    !request.cookies.has('__prerender_bypass') &&
    isPublicReadPath(pathname);

  const isPrefetch = isPrefetchOrRsc(request);
  let renderPath: string | undefined;
  // RSC를 정적 prefetch로 바꾸면 브라우저의 라우터가 렌더 구간이 끝난 뒤에도
  // 그 결과를 재사용할 수 있다. 문서 요청만 공용 렌더를 쓴다.
  if (anonymousRead && !isPrefetch) {
    const now = new Date();
    if (pathname === '/' && !abOn && !searchParams.has(HOME_ENTRY_PARAM))
      renderPath = publicHomeRenderPath(now);
    if (
      pathname === '/book-calendar' &&
      !searchParams.has('m') &&
      !searchParams.has('k') &&
      (!searchParams.has('v') || searchParams.get('v') === 'list')
    )
      renderPath = publicCalendarRenderPath(
        now,
        searchParams.get('v') === 'list' ? 'list' : 'calendar'
      );
  }
  const target = renderPath ? request.nextUrl.clone() : undefined;
  if (target && renderPath) target.pathname = renderPath;
  const { response, user } = anonymousRead
    ? {
        // 경로별 렌더 결과는 Next ISR에만 공유한다. 바깥 응답은 유입 쿠키나
        // 다음 로그인 요청과 섞이지 않게 브라우저/공유 프록시에 저장하지 않는다.
        response: target
          ? NextResponse.rewrite(target, {
              headers: { 'Cache-Control': 'private, no-store' },
            })
          : NextResponse.next(),
        user: null,
      }
    : await updateSession(request);

  if (assignedVariant) {
    response.cookies.set(HERO_VARIANT_COOKIE, assignedVariant, {
      path: '/',
      maxAge: HERO_VARIANT_MAX_AGE_SEC,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      // GA 사용자 속성으로 보내려면 브라우저가 읽어야 한다 — 그룹 이름 외엔 아무것도 담지 않는다
      httpOnly: false,
    });
  } else if (!abOn && currentVariant) {
    // 스위치를 끄면 남은 그룹을 지운다 — 그래야 GA 사용자 속성도 더 이상 보내지 않는다
    response.cookies.delete(HERO_VARIANT_COOKIE);
  }

  if (response.status === 503) return response;

  // 첫 방문 유입 — 처음 온 비로그인 방문자의 출처를 쿠키에 적어 두고, 가입할 때 DB 로 옮긴다
  // (auth/callback → recordSignupAttribution). 로그인 상태·봇·API·prefetch 는 건너뛴다.
  const userAgent = request.headers.get('user-agent');
  if (
    shouldRecordFirstTouch({
      method: request.method,
      pathname: request.nextUrl.pathname,
      hasCookie: request.cookies.has(FIRST_TOUCH_COOKIE),
      isLoggedIn: Boolean(user),
      userAgent,
      isPrefetchOrRsc: isPrefetch,
    })
  ) {
    const firstTouch = buildFirstTouch({
      url: request.nextUrl,
      referer: request.headers.get('referer'),
      userAgent,
      siteHost: request.nextUrl.host,
      now: new Date(),
    });
    response.cookies.set(FIRST_TOUCH_COOKIE, serializeFirstTouch(firstTouch), {
      path: '/',
      maxAge: FIRST_TOUCH_MAX_AGE_SEC,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      // 서버(가입 콜백)만 읽는다
      httpOnly: true,
    });
  }

  // 체험 계정은 읽기만 된다 — /api 쓰기를 라우트에 닿기 전에 돌려보낸다.
  // 라우트 중 16곳은 RLS 를 건너뛰는 service_role 로 쓰기 때문에 DB 정책만으로는 못 막는다.
  if (
    isDemoUser(user) &&
    isDemoBlockedRequest({
      method: request.method,
      pathname: request.nextUrl.pathname,
    })
  ) {
    return copyAuthResponse(
      response,
      NextResponse.json(
        { error: DEMO_READ_ONLY_MESSAGE, code: DEMO_READ_ONLY_CODE },
        { status: 403 }
      )
    );
  }

  if (request.nextUrl.pathname.startsWith('/api/')) {
    const rateLimitResponse = await checkApiRateLimit(request, user);
    if (rateLimitResponse) {
      return copyAuthResponse(response, rateLimitResponse);
    }
  }

  return response;
}

const isPublicReadPath = (pathname: string) =>
  [
    '/',
    '/book-calendar',
    '/about',
    '/updates',
    '/books/all',
    '/book-bingo',
    '/taste-test',
    '/blog',
  ].includes(pathname) || /^\/blog\/[a-z0-9-]+$/.test(pathname);

/**
 * 사람이 주소창·링크로 연 "문서" 요청이 아닌 것 — Next 의 RSC·prefetch, 이미지·스크립트 요청.
 * sec-fetch-dest 가 없는 옛 브라우저는 문서로 본다.
 */
const isPrefetchOrRsc = (request: NextRequest): boolean => {
  const h = request.headers;
  if (h.get('rsc') === '1' || h.has('next-router-prefetch')) return true;
  if ((h.get('purpose') ?? h.get('sec-purpose') ?? '').includes('prefetch'))
    return true;
  const dest = h.get('sec-fetch-dest');
  return dest !== null && dest !== 'document';
};

export const config = {
  matcher: [
    /*
     * 다음 경로를 제외한 모든 경로에서 실행:
     * - _next/static (정적 파일)
     * - _next/image (이미지 최적화)
     * - favicon.ico (파비콘)
     * - monitoring (옛 Sentry 터널 주소. 2026-11-29 터널을 껐지만, 예전 JS 를 캐시한 브라우저가
     *   한동안 보내올 수 있어 세션 확인 없이 404 로 끝나게 남겨 둔다)
     * - sw.js · offline.html · icons/ (서비스워커·PWA 정적 자원 — 세션을 읽을 이유가 없다.
     *   sw.js 는 브라우저가 수시로 갱신 확인을 해서, 태우면 그때마다 Supabase 인증 호출이 나간다)
     * - llms.txt (AI용 사이트 요약 — 빌드 때 만든 정적 텍스트. 크롤러가 가져갈 때마다
     *   세션을 확인할 이유가 없다)
     * - rss.xml (책 이야기 RSS 피드 — ISR 로 CDN 에서 내보낸다. 수집 로봇이 가져갈 때 세션을 볼 이유가 없다)
     * - blog/[slug]/share-image (공개 글만 읽는 공유 그림 — 글 본문과 로그인 API는 계속 세션을 확인한다)
     * - {32자}.txt (IndexNow 키 파일 — 검색엔진이 사이트 주인 확인용으로 가져가는 정적 텍스트, seo/indexNow.ts)
     * - public 폴더의 파일들 (.svg, .png, .avif, .woff2 등)
     *   avif·woff2 가 빠져 있어서 배지 그림(avif)·배지 글꼴(woff2)을 받을 때마다 proxy 가 돌아
     *   Supabase 세션까지 확인했다(2026-11-11 운영에서 페이지당 3~4번 확인 → Vercel CPU 한도).
     * - books/info/ (책 정보 — CDN 에 캐시되는 ISR 페이지. proxy 는 캐시보다 먼저 돌아서,
     *   태우면 캐시된 페이지를 줄 때도 매번 서버 함수가 깨어난다. 이 페이지는 서버에서
     *   로그인을 읽지 않으니 세션 갱신이 필요 없다 — 갱신은 다른 페이지·API 에서 된다)
     */
    '/((?!_next/static|_next/image|favicon.ico|monitoring|sw\\.js|offline\\.html|llms\\.txt|rss\\.xml|[a-f0-9]{32}\\.txt|icons/|books/info/|blog/[^/]+/share-image/?$|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico|woff2?)$).*)',
  ],
};

import { NextRequest, NextResponse } from 'next/server';

import { afterEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  updateSession: vi.fn(),
  checkApiRateLimit: vi.fn(),
}));
vi.mock('@/shared/config/supabase/middleware', () => ({
  updateSession: mocks.updateSession,
}));
vi.mock('@/shared/lib/rate-limit', () => ({
  checkApiRateLimit: mocks.checkApiRateLimit,
}));

import { config, proxy } from '../proxy';

afterEach(() => {
  vi.resetAllMocks();
  vi.unstubAllEnvs();
});

describe('proxy에서 다른 응답을 반환할 때의 세션', () => {
  it('레이트 리밋 응답에도 갱신 쿠키와 캐시 금지 헤더를 유지한다', async () => {
    vi.stubEnv('HERO_AB', 'off');
    const response = NextResponse.next();
    response.cookies.set('sb-test-auth-token', 'rotated', {
      path: '/',
      maxAge: 100,
    });
    response.headers.set('Cache-Control', 'private, no-store');
    mocks.updateSession.mockResolvedValue({ response, user: { id: 'reader' } });
    mocks.checkApiRateLimit.mockResolvedValue(
      NextResponse.json({ error: 'limit' }, { status: 429 })
    );
    const result = await proxy(
      new NextRequest('https://page0127.com/api/books')
    );
    expect(result.status).toBe(429);
    expect(result.cookies.get('sb-test-auth-token')?.value).toBe('rotated');
    expect(result.headers.get('Cache-Control')).toContain('no-store');
  });

  it('인증 확인 장애 응답을 다른 응답으로 덮지 않는다', async () => {
    const response = NextResponse.json(
      { error: 'unavailable' },
      { status: 503 }
    );
    mocks.updateSession.mockResolvedValue({ response, user: null });
    expect(
      await proxy(new NextRequest('https://page0127.com/api/auth/me'))
    ).toBe(response);
    expect(mocks.checkApiRateLimit).not.toHaveBeenCalled();
  });
});

describe('proxy 체험 계정 읽기 전용', () => {
  const demoUser = { id: 'demo', app_metadata: { demo: true } };

  it('체험 계정의 /api 쓰기는 라우트에 닿기 전에 403 으로 돌려보낸다', async () => {
    vi.stubEnv('HERO_AB', 'off');
    mocks.updateSession.mockResolvedValue({
      response: NextResponse.next(),
      user: demoUser,
    });
    const result = await proxy(
      new NextRequest('https://page0127.com/api/books', { method: 'POST' })
    );
    expect(result.status).toBe(403);
    expect(await result.json()).toMatchObject({ code: 'DEMO_READ_ONLY' });
    expect(mocks.checkApiRateLimit).not.toHaveBeenCalled();
  });

  it('체험 계정의 읽기 요청은 그대로 통과한다', async () => {
    vi.stubEnv('HERO_AB', 'off');
    mocks.updateSession.mockResolvedValue({
      response: NextResponse.next(),
      user: demoUser,
    });
    mocks.checkApiRateLimit.mockResolvedValue(null);
    const result = await proxy(
      new NextRequest('https://page0127.com/api/books')
    );
    expect(result.status).toBe(200);
  });

  it('일반 사용자의 쓰기는 막지 않는다', async () => {
    vi.stubEnv('HERO_AB', 'off');
    mocks.updateSession.mockResolvedValue({
      response: NextResponse.next(),
      user: { id: 'reader', app_metadata: {} },
    });
    mocks.checkApiRateLimit.mockResolvedValue(null);
    const result = await proxy(
      new NextRequest('https://page0127.com/api/books', { method: 'POST' })
    );
    expect(result.status).toBe(200);
  });
});

describe('proxy matcher — 정적 파일에는 proxy(세션 확인)를 태우지 않는다', () => {
  // Next 는 matcher 문자열을 path-to-regexp 로 바꿔 쓰지만, 이 패턴은 "/(...)" 하나뿐이라
  // 앞의 "/" 를 붙인 정규식으로 같은 판정을 재현할 수 있다.
  const [pattern] = config.matcher;
  const matches = (path: string) => new RegExp(`^${pattern}$`).test(path);

  it.each([
    '/badges/editorial/sized/story-art-v3-640.avif',
    '/badges/editorial/cover-sans.woff2',
    '/images/hero.webp',
    '/brand/logo.svg',
    '/favicon.ico',
    '/_next/static/chunks/main.js',
    '/sw.js',
    '/llms.txt',
    // IndexNow 키 파일 — 검색엔진이 주인 확인용으로 가져간다
    '/41e1f9d61044d2c4939d00316430426a.txt',
    // 책 정보는 CDN 캐시 페이지 — proxy 가 돌면 캐시를 줘도 함수가 깨어난다
    '/books/info/abc-123',
    '/books/info/abc-123/opengraph-image-1ram65',
    '/blog/daeonsil-repair-report/share-image',
    '/blog/daeonsil-repair-report/share-image/',
  ])('%s 는 건너뛴다', (path) => {
    expect(matches(path)).toBe(false);
  });

  it.each([
    '/',
    '/books/all',
    '/books/mine/abc-123',
    '/stronger_khj',
    '/about',
    '/blog',
    '/blog/daeonsil-repair-report',
    '/blog/share-image',
    '/blog/daeonsil-repair-report/share-image-extra',
    '/api/story-videos/story/video',
    '/api/auth/me',
    '/api/books/info/9788936434120/me',
  ])('%s 는 태운다', (path) => {
    expect(matches(path)).toBe(true);
  });
});

describe('비회원 공개 화면 재사용', () => {
  it('홈 주소와 첫 방문 유입을 유지하며 공용 렌더로 보낸다', async () => {
    vi.stubEnv('HERO_AB', 'off');
    const response = await proxy(
      new NextRequest('https://page0127.com/?utm_source=fixture', {
        headers: { 'user-agent': 'Mozilla/5.0' },
      })
    );
    expect(mocks.updateSession).not.toHaveBeenCalled();
    expect(response.headers.get('x-middleware-rewrite')).toMatch(
      /^https:\/\/page0127\.com\/public-render\/home\/\d+\?utm_source=fixture$/
    );
    expect(response.headers.get('Cache-Control')).toContain('private');
    expect(response.headers.get('Set-Cookie')).toContain('p27_ft=');
  });

  it.each([
    { hours: '14:59:59', day: '2027-01-01', view: 'calendar' },
    { hours: '15:00:00', day: '2027-01-02', view: 'list' },
  ])(
    '한국 자정 $hours UTC에 해당 날짜의 달력을 쓴다',
    async ({ hours, day, view }) => {
      vi.setSystemTime(new Date(`2027-01-01T${hours}Z`));
      try {
        const suffix = view === 'list' ? '?v=list' : '';
        const response = await proxy(
          new NextRequest(`https://page0127.com/book-calendar${suffix}`)
        );
        expect(response.headers.get('x-middleware-rewrite')).toBe(
          `https://page0127.com/public-render/calendar/${day}/${view}${suffix}`
        );
        expect(mocks.updateSession).not.toHaveBeenCalled();
      } finally {
        vi.useRealTimers();
      }
    }
  );

  it.each([
    '/?from=share',
    '/book-calendar?m=2027-02',
    '/book-calendar?k=exhibition',
    '/blog/fixture',
  ])('공개 경로 %s의 기존 화면을 사용한다', async (path) => {
    const response = await proxy(
      new NextRequest(`https://page0127.com${path}`)
    );
    expect(response.headers.has('x-middleware-rewrite')).toBe(false);
    expect(mocks.updateSession).not.toHaveBeenCalled();
  });

  it('홈과 달력의 RSC prefetch는 문서 렌더 및 유입 캐시를 사용하지 않는다', async () => {
    for (const path of ['/', '/book-calendar?v=list']) {
      const response = await proxy(
        new NextRequest(`https://page0127.com${path}`, {
          headers: { rsc: '1', 'next-router-prefetch': '1' },
        })
      );
      expect(response.headers.has('x-middleware-rewrite')).toBe(false);
      expect(response.headers.has('Set-Cookie')).toBe(false);
    }
    expect(mocks.updateSession).not.toHaveBeenCalled();
  });

  it('홈 실험 활성화 중에는 공용 렌더를 사용하지 않는다', async () => {
    vi.stubEnv('HERO_AB', 'on');
    const request = new NextRequest('https://page0127.com/');
    mocks.updateSession.mockResolvedValue({
      response: NextResponse.next(),
      user: null,
    });
    const response = await proxy(request);
    expect(mocks.updateSession).toHaveBeenCalledWith(request);
    expect(request.cookies.get('hero_variant')?.value).toMatch(/^[ab]$/);
    expect(response.headers.has('x-middleware-rewrite')).toBe(false);
  });

  it.each([
    {
      path: '/',
      headers: new Headers({ cookie: 'sb-test-auth-token.0=fixture' }),
    },
    {
      path: '/book-calendar',
      headers: new Headers({ authorization: 'Bearer fixture' }),
    },
    {
      path: '/',
      headers: new Headers({ cookie: '__prerender_bypass=fixture' }),
    },
    { path: '/books/add' },
    { path: '/admin/book-calendar' },
    { path: '/api/books', method: 'GET' },
    { path: '/', method: 'POST' },
  ])(
    '세션 경계 $path $headers $method에는 기존 검사를 거친다',
    async ({ path, headers, method }) => {
      mocks.updateSession.mockResolvedValue({
        response: NextResponse.next(),
        user: null,
      });
      const response = await proxy(
        new NextRequest(`https://page0127.com${path}`, {
          headers,
          method,
        })
      );
      expect(response.headers.has('x-middleware-rewrite')).toBe(false);
      expect(mocks.updateSession).toHaveBeenCalledOnce();
    }
  );

  it('내부 렌더 주소에 직접 접근할 수 없다', async () => {
    const response = await proxy(
      new NextRequest('https://page0127.com/public-render/home/30000000')
    );
    expect(response.status).toBe(404);
    expect(mocks.updateSession).not.toHaveBeenCalled();
  });
});

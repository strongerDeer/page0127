import { runInNewContext } from 'node:vm';
import { describe, expect, it, vi } from 'vitest';

import {
  ADMIN_DEVICE_KEY,
  GoogleAnalytics,
  isNonProductionEnv,
  MEASUREMENT_UA_PATTERN,
} from './GoogleAnalytics';

import type { ReactElement } from 'react';

const GA_ID = 'G-TEST';
const DESKTOP_CHROME =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36';

/**
 * ga-init 인라인 스크립트를 가짜 window 에서 실제로 실행해 ga-disable 스위치가 켜지는지 본다.
 * 학습 포인트: 문자열로 주입되는 스크립트는 타입 검사가 안 되므로, node:vm 으로 돌려 봐야 오타를 잡는다.
 */
const runGaInit = (opts: {
  userAgent: string;
  storage: unknown;
  webdriver?: boolean;
  href?: string;
  standalone?: boolean;
  /** document.cookie — 로그인 쿠키(sb-…-auth-token)가 있으면 회원 */
  cookie?: string;
  session?: {
    getItem: (k: string) => string | null;
    setItem: (k: string, v: string) => void;
  };
}) => {
  vi.stubEnv('NEXT_PUBLIC_GA_ID', GA_ID);
  const fragment = GoogleAnalytics() as ReactElement<{
    children: string;
  }>;
  vi.unstubAllEnvs();
  const initScript = fragment.props.children;

  // 브라우저처럼 window 가 곧 전역 객체여야 dataLayer 같은 전역 참조가 풀린다
  const replaced: { state: unknown; url: string }[] = [];
  const window: Record<string, unknown> = {
    navigator: { userAgent: opts.userAgent, webdriver: opts.webdriver },
    localStorage: opts.storage,
    location: new URL(opts.href ?? 'https://page0127.com/'),
    URL,
    matchMedia: () => ({ matches: opts.standalone === true }),
    sessionStorage: opts.session ?? { getItem: () => null, setItem: () => {} },
    Event,
    dispatchEvent: vi.fn(),
    addEventListener: () => {},
    document: {
      cookie: opts.cookie ?? '',
      createElement: () => ({}),
      head: { appendChild: vi.fn() },
    },
    history: {
      state: { __NA: true },
      replaceState: (state: unknown, _title: string, url: string) => {
        replaced.push({ state, url });
      },
    },
  };
  window.window = window;
  runInNewContext(initScript, window);
  window.replaced = replaced;
  return window;
};

const isDisabled = (opts: Parameters<typeof runGaInit>[0]) =>
  runGaInit(opts)[`ga-disable-${GA_ID}`] === true;

/** gtag('config', ID, 옵션) 으로 넘긴 옵션 — dataLayer 에 arguments 로 쌓인다 */
const configOptions = (opts: Parameters<typeof runGaInit>[0]) => {
  const dataLayer = runGaInit(opts).dataLayer as ArrayLike<unknown>[];
  const config = dataLayer.find((args) => args[0] === 'config');
  return config?.[2] as { page_location?: string } | undefined;
};

const SHARE_URL = 'https://page0127.com/stronger_deer?from=share';
/** 이 PR 전에 보낸 긴 utm 링크 — 이미 퍼져 있어서 계속 받아야 한다 */
const LEGACY_SHARE_URL =
  'https://page0127.com/stronger_deer?utm_source=share&utm_medium=social&utm_campaign=share_library&utm_content=native';
const KAKAO_IPHONE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 KAKAOTALK 10.8.0';

const storageWith = (value: string | null) => ({
  getItem: (key: string) => (key === ADMIN_DEVICE_KEY ? value : null),
});

describe('ga-init 전송 차단', () => {
  it('관리자 기기 표시가 있으면 끈다', () => {
    expect(
      isDisabled({ userAgent: DESKTOP_CHROME, storage: storageWith('1') })
    ).toBe(true);
  });

  it('표시가 없는 일반 브라우저는 그대로 보낸다', () => {
    expect(
      isDisabled({ userAgent: DESKTOP_CHROME, storage: storageWith(null) })
    ).toBe(false);
  });

  it('자동화 브라우저(navigator.webdriver)는 UA 가 평범해도 끈다', () => {
    expect(
      isDisabled({
        userAgent: DESKTOP_CHROME,
        storage: storageWith(null),
        webdriver: true,
      })
    ).toBe(true);
  });

  it('저장소 접근이 막혀도(시크릿 창 등) 스크립트가 죽지 않는다', () => {
    const blocked = {
      getItem: () => {
        throw new Error('SecurityError');
      },
    };
    expect(isDisabled({ userAgent: DESKTOP_CHROME, storage: blocked })).toBe(
      false
    );
  });
});

describe('공유 링크 출처', () => {
  it('?from=share 를 서재 공유 utm 으로 펼쳐 보낸다', () => {
    const loc = configOptions({
      userAgent: DESKTOP_CHROME,
      storage: storageWith(null),
      href: SHARE_URL,
    })?.page_location;
    const url = new URL(loc ?? '');
    expect(url.pathname).toBe('/stronger_deer');
    expect(Object.fromEntries(url.searchParams)).toEqual({
      utm_source: 'share',
      utm_medium: 'social',
      utm_campaign: 'share_library',
    });
  });

  it('책 경로는 share_book, 원래 쿼리는 남긴다', () => {
    const loc = configOptions({
      userAgent: DESKTOP_CHROME,
      storage: storageWith(null),
      href: 'https://page0127.com/stronger_deer/9c93e4f0?tab=review&from=share',
    })?.page_location;
    const url = new URL(loc ?? '');
    expect(url.searchParams.get('utm_campaign')).toBe('share_book');
    expect(url.searchParams.get('tab')).toBe('review');
    expect(url.searchParams.has('from')).toBe(false);
  });

  it('성향 테스트 결과 공유는 책이 아니라 share_taste_test', () => {
    const loc = configOptions({
      userAgent: DESKTOP_CHROME,
      storage: storageWith(null),
      href: 'https://page0127.com/taste-test/character?from=share',
    })?.page_location;
    const url = new URL(loc ?? '');
    expect(url.searchParams.get('utm_campaign')).toBe('share_taste_test');
  });

  it('주소창의 from=share 는 라우터 상태를 지킨 채 지운다', () => {
    const { replaced } = runGaInit({
      userAgent: DESKTOP_CHROME,
      storage: storageWith(null),
      href: 'https://page0127.com/stronger_deer?tab=review&from=share#top',
    }) as { replaced: { state: unknown; url: string }[] };
    expect(replaced).toEqual([
      { state: { __NA: true }, url: '/stronger_deer?tab=review#top' },
    ]);
  });

  it('카톡 안에서 열면 utm_source 를 kakaotalk 으로 바꿔 보낸다', () => {
    const loc = configOptions({
      userAgent: KAKAO_IPHONE,
      storage: storageWith(null),
      href: SHARE_URL,
    })?.page_location;
    expect(new URL(loc ?? '').searchParams.get('utm_source')).toBe('kakaotalk');
  });

  it('예전 utm 링크도 카톡 안에서 열면 kakaotalk 으로 바꾼다', () => {
    const loc = configOptions({
      userAgent: KAKAO_IPHONE,
      storage: storageWith(null),
      href: LEGACY_SHARE_URL,
    })?.page_location;
    expect(new URL(loc ?? '').searchParams.get('utm_source')).toBe('kakaotalk');
  });

  it('예전 utm 링크를 앱 밖 브라우저로 열면 주소를 그대로 둔다', () => {
    expect(
      configOptions({
        userAgent: DESKTOP_CHROME,
        storage: storageWith(null),
        href: LEGACY_SHARE_URL,
      })?.page_location
    ).toBeUndefined();
  });

  it('공유 링크가 아니면 인앱이어도 건드리지 않는다', () => {
    expect(
      configOptions({
        userAgent: KAKAO_IPHONE,
        storage: storageWith(null),
        href: 'https://page0127.com/?utm_source=instagram_bio',
      })?.page_location
    ).toBeUndefined();
  });
});

describe('홈 화면 앱 사용', () => {
  /** gtag('event', 이름) 으로 쌓인 이벤트 이름들 */
  const events = (opts: Parameters<typeof runGaInit>[0]) =>
    (runGaInit(opts).dataLayer as ArrayLike<unknown>[])
      .filter((args) => args[0] === 'event')
      .map((args) => args[1]);

  const memorySession = () => {
    const m = new Map<string, string>();
    return {
      getItem: (k: string) => m.get(k) ?? null,
      setItem: (k: string, v: string) => void m.set(k, v),
    };
  };

  it('설치한 앱으로 열면 세션마다 한 번 app_open 을 보낸다', () => {
    const session = memorySession();
    const opts = {
      userAgent: DESKTOP_CHROME,
      storage: storageWith(null),
      standalone: true,
      session,
    };
    expect(events(opts)).toEqual(['app_open']);
    // 같은 세션에서 다른 페이지를 열어도 다시 세지 않는다
    expect(events(opts)).toEqual([]);
  });

  it('브라우저 탭에서는 보내지 않는다', () => {
    expect(
      events({
        userAgent: DESKTOP_CHROME,
        storage: storageWith(null),
        session: memorySession(),
      })
    ).toEqual([]);
  });
});

describe('MEASUREMENT_UA_PATTERN', () => {
  it('Lighthouse·헤드리스 크롬은 측정 도구로 본다', () => {
    expect(
      MEASUREMENT_UA_PATTERN.test(
        'Mozilla/5.0 (Linux; Android 11; moto g power (2022)) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/129.0.0.0 Mobile Safari/537.36 Chrome-Lighthouse'
      )
    ).toBe(true);
    expect(
      MEASUREMENT_UA_PATTERN.test(
        'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/140.0.0.0 Safari/537.36'
      )
    ).toBe(true);
  });

  it('일반 사용자 브라우저는 그대로 보낸다', () => {
    expect(
      MEASUREMENT_UA_PATTERN.test(
        'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'
      )
    ).toBe(false);
    expect(
      MEASUREMENT_UA_PATTERN.test(
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36'
      )
    ).toBe(false);
  });
});

describe('isNonProductionEnv', () => {
  const env = (vars: Record<string, string>) =>
    vars as unknown as NodeJS.ProcessEnv;

  it('로컬 개발 서버·Vercel 미리보기에서는 GA 를 넣지 않는다', () => {
    expect(isNonProductionEnv(env({ NODE_ENV: 'development' }))).toBe(true);
    expect(
      isNonProductionEnv(env({ NODE_ENV: 'production', VERCEL_ENV: 'preview' }))
    ).toBe(true);
  });

  it('운영 배포와 VERCEL_ENV 없는 빌드는 그대로 둔다', () => {
    expect(
      isNonProductionEnv(
        env({ NODE_ENV: 'production', VERCEL_ENV: 'production' })
      )
    ).toBe(false);
    expect(isNonProductionEnv(env({ NODE_ENV: 'production' }))).toBe(false);
  });
});

describe('회원·손님 표시(GA 사용자 속성 visitor_type)', () => {
  const calls = (opts: Parameters<typeof runGaInit>[0]) =>
    Array.from(runGaInit(opts).dataLayer as ArrayLike<unknown>[]).map((a) =>
      Array.from(a as ArrayLike<unknown>)
    );
  const visitorType = (opts: Parameters<typeof runGaInit>[0]) =>
    (
      calls(opts).find(
        (a) => a[0] === 'set' && a[1] === 'user_properties'
      )?.[2] as { visitor_type?: string } | undefined
    )?.visitor_type;

  it('로그인 쿠키가 있으면 member', () => {
    expect(
      visitorType({
        userAgent: DESKTOP_CHROME,
        storage: storageWith(null),
        cookie: 'theme=dark; sb-abc-auth-token.0=xyz',
      })
    ).toBe('member');
  });

  it('쿠키가 없으면 guest', () => {
    expect(
      visitorType({
        userAgent: DESKTOP_CHROME,
        storage: storageWith(null),
        cookie: 'theme=dark',
      })
    ).toBe('guest');
  });

  it('첫 page_view 에 붙도록 config 보다 먼저 보낸다', () => {
    const all = calls({
      userAgent: DESKTOP_CHROME,
      storage: storageWith(null),
    });
    const setAt = all.findIndex(
      (a) => a[0] === 'set' && a[1] === 'user_properties'
    );
    const configAt = all.findIndex((a) => a[0] === 'config');
    expect(setAt).toBeGreaterThanOrEqual(0);
    expect(setAt).toBeLessThan(configAt);
  });
});

it.each([
  'file:///C:/Pictures/book.html',
  'https://page0127.com.example.org/',
  'blob:https://page0127.com/id',
])('복사본 %s 에서 GA를 시작하지 않는다', (href) => {
  const win = runGaInit({ userAgent: DESKTOP_CHROME, storage: null, href });
  expect(win.dataLayer).toBeUndefined();
  expect(win.gtag).toBeUndefined();
  expect((win.document as Document).head.appendChild).not.toHaveBeenCalled();
});

it('운영 문서에서는 GA 스크립트를 한 번 불러온다', () => {
  const win = runGaInit({ userAgent: DESKTOP_CHROME, storage: null });
  const append = (win.document as Document).head.appendChild;
  expect(append).toHaveBeenCalledTimes(1);
  expect(append).toHaveBeenCalledWith(
    expect.objectContaining({
      src: 'https://www.googletagmanager.com/gtag/js?id=G-TEST',
    })
  );
});

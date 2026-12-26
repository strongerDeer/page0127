import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { ADMIN_DEVICE_KEY } from './GoogleAnalytics';
import { NaverAnalytics } from './NaverAnalytics';
import { sendNaverPageview, shouldSendNaverPageview } from './naverWcs';

const WA_ID = 'testwa123';
const DESKTOP_CHROME =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36';

/** 가짜 브라우저 전역 — wcslog.js 가 로드된 상태를 흉내 낸다 */
const setupBrowser = (opts: {
  userAgent?: string;
  webdriver?: boolean;
  adminDevice?: boolean;
  loaded?: boolean;
}) => {
  vi.stubGlobal('location', new URL('https://page0127.com'));
  const wcsDo = vi.fn();
  const win: Partial<Window> = opts.loaded === false ? {} : { wcs_do: wcsDo };
  vi.stubGlobal('window', win);
  vi.stubGlobal('navigator', {
    userAgent: opts.userAgent ?? DESKTOP_CHROME,
    webdriver: opts.webdriver ?? false,
  });
  vi.stubGlobal('localStorage', {
    getItem: (k: string) =>
      opts.adminDevice && k === ADMIN_DEVICE_KEY ? '1' : null,
  });
  return { win, wcsDo };
};

beforeEach(() => {
  vi.unstubAllGlobals();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('NaverAnalytics 렌더 조건', () => {
  it('사이트 ID 가 없으면 아무것도 넣지 않는다', () => {
    vi.stubEnv('NEXT_PUBLIC_NAVER_WA_ID', '');
    vi.stubEnv('VERCEL_ENV', 'production');
    expect(NaverAnalytics()).toBeNull();
  });

  it('PR 미리보기 배포에서는 넣지 않는다', () => {
    vi.stubEnv('NEXT_PUBLIC_NAVER_WA_ID', WA_ID);
    vi.stubEnv('VERCEL_ENV', 'preview');
    expect(NaverAnalytics()).toBeNull();
  });

  it('운영에서 ID 가 있으면 트래커를 넣는다', () => {
    vi.stubEnv('NEXT_PUBLIC_NAVER_WA_ID', WA_ID);
    vi.stubEnv('VERCEL_ENV', 'production');
    expect(NaverAnalytics()).not.toBeNull();
  });
});

describe('sendNaverPageview', () => {
  it('일반 브라우저에서는 사이트 ID 를 넣고 wcs_do 를 부른다', () => {
    const { win, wcsDo } = setupBrowser({});
    expect(sendNaverPageview(WA_ID)).toBe(true);
    expect(wcsDo).toHaveBeenCalledTimes(1);
    expect(win.wcs_add).toEqual({ wa: WA_ID });
  });

  it('스크립트가 아직 안 왔으면(lazyOnload 전) 보내지 않는다', () => {
    setupBrowser({ loaded: false });
    expect(sendNaverPageview(WA_ID)).toBe(false);
  });

  it('관리자 기기는 보내지 않는다', () => {
    const { wcsDo } = setupBrowser({ adminDevice: true });
    expect(sendNaverPageview(WA_ID)).toBe(false);
    expect(wcsDo).not.toHaveBeenCalled();
  });

  it('자동화 브라우저(navigator.webdriver)는 보내지 않는다', () => {
    const { wcsDo } = setupBrowser({ webdriver: true });
    expect(sendNaverPageview(WA_ID)).toBe(false);
    expect(wcsDo).not.toHaveBeenCalled();
  });

  it('Lighthouse·헤드리스 측정 도구는 보내지 않는다', () => {
    setupBrowser({ userAgent: `${DESKTOP_CHROME} Chrome-Lighthouse` });
    expect(shouldSendNaverPageview()).toBe(false);
    setupBrowser({
      userAgent: DESKTOP_CHROME.replace('Chrome/', 'HeadlessChrome/'),
    });
    expect(shouldSendNaverPageview()).toBe(false);
  });

  it('wcs_do 가 던져도 화면이 깨지지 않는다', () => {
    const { wcsDo } = setupBrowser({});
    wcsDo.mockImplementation(() => {
      throw new Error('boom');
    });
    expect(sendNaverPageview(WA_ID)).toBe(false);
  });
});

it.each([
  'file:///C:/Pictures/book.html',
  'https://page0127.com.example.org/',
  'http://page0127.com',
  'https://localhost:3000',
  'https://page0127.com:8443',
  'blob:https://page0127.com/id',
])('복사본 %s 에서는 기존 네이버 스크립트가 있어도 전송하지 않는다', (href) => {
  const { wcsDo } = setupBrowser({});
  vi.stubGlobal('location', new URL(href));
  expect(sendNaverPageview(WA_ID)).toBe(false);
  expect(wcsDo).not.toHaveBeenCalled();
});

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { setClarityTag } from './clarity';
import { markAdminDevice } from './MarkAdminDevice';
import { trackEvent } from './trackEvent';
import { setGaVisitorType } from './visitorType';

const store = new Map<string, string>();

beforeEach(() => {
  vi.stubGlobal('location', new URL('https://page0127.com'));
  store.clear();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => store.set(k, v),
  });
  vi.stubGlobal('document', { cookie: '' });
  vi.stubEnv('NEXT_PUBLIC_GA_ID', 'G-TEST');
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('trackEvent', () => {
  it('예전 그룹 쿠키가 있어도 클릭과 가입 이벤트만 전송한다', () => {
    const gtag = vi.fn();
    const clarity = vi.fn();
    vi.stubGlobal('document', { cookie: 'hero_variant=b' });
    vi.stubGlobal('window', { gtag, clarity });

    trackEvent('cta_click', { location: 'cover_belt' });
    trackEvent('sign_up', { method: 'kakao' });

    expect(gtag.mock.calls).toEqual([
      ['event', 'cta_click', { location: 'cover_belt' }],
      ['event', 'sign_up', { method: 'kakao' }],
    ]);
    expect(clarity.mock.calls).toEqual([
      ['event', 'cta_click:cover_belt'],
      ['event', 'sign_up'],
    ]);
  });

  it('GA 로 보내고, 깔때기 갈림길 이벤트는 Clarity 에도 표시한다', () => {
    const gtag = vi.fn();
    const clarity = vi.fn();
    vi.stubGlobal('window', { gtag, clarity });

    trackEvent('cta_click', { location: 'cover_belt' });
    trackEvent('sign_up', { method: 'kakao' });
    trackEvent('like_add');

    expect(gtag).toHaveBeenCalledWith('event', 'cta_click', {
      location: 'cover_belt',
    });
    expect(clarity.mock.calls).toEqual([
      ['event', 'cta_click:cover_belt'],
      ['event', 'sign_up'],
    ]);
  });

  it('Clarity 가 없는 기기(운영자·로컬)에서도 GA 는 그대로 보낸다', () => {
    const gtag = vi.fn();
    vi.stubGlobal('window', { gtag });
    trackEvent('book_add', { status: 'done' });
    expect(gtag).toHaveBeenCalledTimes(1);
  });

  it('세션 중에 운영자 기기로 표시되면 그 자리에서 GA·Clarity 전송을 멈춘다', () => {
    const gtag = vi.fn();
    const clarity = vi.fn();
    const win: Record<string, unknown> = { gtag, clarity };
    vi.stubGlobal('window', win);

    trackEvent('login_start', { method: 'google' });
    markAdminDevice(); // 테스트 계정 로그인 확인(RecordingExclusionReporter)
    trackEvent('book_add');

    expect(gtag).toHaveBeenCalledTimes(1);
    expect(clarity).toHaveBeenCalledTimes(1);
    // 자동 page_view 도 멈추도록 GA 공식 스위치를 켠다
    expect(win['ga-disable-G-TEST']).toBe(true);
  });
});

it('Clarity 초기화 전에도 인증·필사·책 등록 이름만 큐에 남긴다', () => {
  const win = new EventTarget() as Window;
  vi.stubEnv('NEXT_PUBLIC_CLARITY_ID', 'test');
  vi.stubGlobal('window', win);
  const events = [
    'login_success',
    'login_failed',
    'login_cancelled',
    'login_interrupted',
    'login_outcome_unknown',
    'typing_progress_restored',
    'typing_page_complete',
    'typing_page_saved',
    'book_add',
  ] as const;
  for (const event of events) trackEvent(event, { work: 'example' });
  expect((win.clarity as unknown as { q: string[][] }).q).toEqual(
    events.map((name) => ['event', name])
  );
});

it('저장본에 GA와 Clarity가 이미 있어도 이벤트와 태그를 보내지 않는다', () => {
  const gtag = vi.fn(),
    clarity = vi.fn();
  vi.stubGlobal('location', new URL('file:///C:/Pictures/book.html'));
  vi.stubGlobal('window', { gtag, clarity });
  trackEvent('book_add');
  setGaVisitorType(true);
  setClarityTag('account', 'demo');
  expect(gtag).not.toHaveBeenCalled();
  expect(clarity).not.toHaveBeenCalled();
});

it('인증 복귀가 초기화보다 빠르면 준비 후 GA만 한 번 전송한다', () => {
  const clarity = vi.fn();
  const win = Object.assign(new EventTarget(), { clarity });
  vi.stubGlobal('window', win);
  trackEvent('login_cancelled', { method: 'google' });
  const gtag = vi.fn();
  Object.assign(win, { gtag });
  win.dispatchEvent(new Event('page0127:ga-ready'));
  win.dispatchEvent(new Event('page0127:ga-ready'));
  expect(gtag.mock.calls).toEqual([
    ['event', 'login_cancelled', { method: 'google' }],
  ]);
  expect(clarity).toHaveBeenCalledOnce();
});

it('공유 원문·임의 성향 출처를 제외하고 초기 노출을 준비 후 한 번만 보낸다', () => {
  const win = new EventTarget();
  vi.stubGlobal('window', win);
  trackEvent('home_cta_view', { location: 'home_cover_join' });
  const gtag = vi.fn();
  Object.assign(win, { gtag });
  win.dispatchEvent(new Event('page0127:ga-ready'));
  win.dispatchEvent(new Event('page0127:ga-ready'));
  const share = {
    method: 'copy',
    location: 'library',
    path: '/private',
  } as const;
  trackEvent('share_click', share);
  trackEvent('taste_test_save', { location: 'private', a: 'private' });
  expect(gtag.mock.calls).toEqual([
    ['event', 'home_cta_view', { location: 'home_cover_join' }],
    ['event', 'share_click', { method: 'copy', location: 'library' }],
    ['event', 'taste_test_save', { location: 'direct' }],
  ]);
});

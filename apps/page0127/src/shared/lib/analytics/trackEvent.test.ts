import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { markAdminDevice } from './MarkAdminDevice';
import { trackEvent } from './trackEvent';

const store = new Map<string, string>();

beforeEach(() => {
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
  const win = {} as Window;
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

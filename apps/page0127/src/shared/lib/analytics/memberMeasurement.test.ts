import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { canMeasureMember, observeOnboarding } from './memberMeasurement';

const gtag = vi.fn();
beforeEach(() => {
  const storage = new Map<string, string>();
  vi.stubGlobal('sessionStorage', {
    getItem: (k: string) => storage.get(k),
    setItem: (k: string, v: string) => storage.set(k, v),
  });
  vi.stubGlobal('location', new URL('https://page0127.com/onboarding'));
  vi.stubGlobal('window', { gtag });
  vi.stubGlobal('navigator', { webdriver: false });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

it.each([
  { excluded: true, demo: false },
  { excluded: false, demo: true },
  { excluded: false, demo: false },
])(
  '운영자·테스트·체험·판정 누락은 가입 통계에 섞지 않는다 %j',
  async (policy) => {
    vi.stubGlobal('fetch', async () => Response.json(policy));
    await observeOnboarding();
    expect(gtag).not.toHaveBeenCalled();
  }
);

it('인증 복귀와 가입 화면이 판정을 공유하고 재방문·중복 렌더에도 한 번만 보낸다', async () => {
  const fetch = vi.fn(async () =>
    Response.json({ excluded: false, demo: false, member: true })
  );
  vi.stubGlobal('fetch', fetch);
  await Promise.all([
    canMeasureMember(),
    observeOnboarding(),
    observeOnboarding(),
  ]);
  expect(fetch).toHaveBeenCalledOnce();
  await observeOnboarding();
  expect(gtag.mock.calls).toEqual([['event', 'onboarding_start', undefined]]);
});

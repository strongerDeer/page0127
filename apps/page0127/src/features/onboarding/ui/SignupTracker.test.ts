import { afterEach, expect, it, vi } from 'vitest';

import { canMeasureMember } from '@/shared/lib/analytics/memberMeasurement';
import { trackEvent } from '@/shared/lib/analytics/trackEvent';

import { reportSignupArrival } from './SignupTracker';

vi.mock('@/shared/lib/analytics/memberMeasurement', () => ({
  canMeasureMember: vi.fn(),
  endOnboardingObservation: vi.fn(),
}));
vi.mock('@/shared/lib/analytics/trackEvent', () => ({ trackEvent: vi.fn() }));

function arrival(path: string, cookie = 'p27_signup_arrival=kakao') {
  const location = new URL(path, 'https://page0127.com');
  vi.stubGlobal('window', {
    location,
    history: {
      replaceState: (_: unknown, __: string, url: string) => {
        location.href = url;
      },
    },
  });
  vi.stubGlobal('document', { cookie });
  return location;
}
afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});
it.each([
  [
    '/books/add?from=reading-stats&welcome=kakao#here',
    'blog_reading_stats_record',
  ],
  ['/typing/little-prince?resume=1&welcome=kakao', 'typing_result_login'],
  ['/taste-test/sample?a=private&claim=1&welcome=kakao', 'taste_test_join'],
  ['/onboarding/books?welcome=kakao', undefined],
  ['/library/room?welcome=kakao', undefined],
])(
  '가입 후 %s 복귀 · 반복 실행 및 과거 주소 재방문',
  async (path, location) => {
    vi.mocked(canMeasureMember).mockResolvedValue(true);
    const url = arrival(path);
    const original = new URL(url);
    original.searchParams.delete('welcome');
    reportSignupArrival();
    reportSignupArrival();
    url.searchParams.set('welcome', 'kakao');
    reportSignupArrival();
    await Promise.resolve();
    expect(url.href).toEqual(original.href);
    expect(trackEvent).toHaveBeenCalledExactlyOnceWith('sign_up', {
      method: 'kakao',
      ...(location ? { location } : {}),
    });
  }
);
it.each([false, null])('제외 계정이나 판정 불가 · %s', async (allowed) => {
  vi.mocked(canMeasureMember).mockResolvedValue(allowed);
  arrival('/books/add?welcome=kakao');
  reportSignupArrival();
  await Promise.resolve();
  expect(trackEvent).not.toHaveBeenCalled();
});
it('가입 표시만 복사한 주소와 기존 로그인은 제외', () => {
  arrival('/books/add?welcome=kakao', '');
  reportSignupArrival();
  arrival('/books/add');
  reportSignupArrival();
  expect(canMeasureMember).not.toHaveBeenCalled();
});

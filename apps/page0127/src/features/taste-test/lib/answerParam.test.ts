import { describe, expect, it } from 'vitest';

import { toPostLoginPath } from '@/shared/lib/auth/onboardingRedirect';

import { toTasteJoinPath } from './answerParam';

describe('toTasteJoinPath — 테스트 결과 "내 책장 만들기" 주소', () => {
  const path = toTasteJoinPath('idea-collector', '012301230101');

  it('로그인 화면으로 가고, 돌아올 곳은 내 결과 + claim 표시', () => {
    const url = new URL(path, 'https://page0127.test');
    expect(url.pathname).toBe('/login');
    expect(url.searchParams.get('redirect')).toBe(
      '/taste-test/idea-collector?a=012301230101&claim=1'
    );
  });

  it('새 사용자는 온보딩을 거쳐 같은 결과로, 기존 사용자는 바로 결과로 돌아온다', () => {
    const next = new URL(path, 'https://page0127.test').searchParams.get(
      'redirect'
    );
    expect(toPostLoginPath({ username: null, onboardedAt: null, next })).toBe(
      `/onboarding?next=${encodeURIComponent(next!)}`
    );
    expect(
      toPostLoginPath({ username: 'reader', onboardedAt: '2026-12-04', next })
    ).toBe('/taste-test/idea-collector?a=012301230101&claim=1');
  });
});

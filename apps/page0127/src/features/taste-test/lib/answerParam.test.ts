import { describe, expect, it } from 'vitest';

import { toPostLoginPath } from '@/shared/lib/auth/onboardingRedirect';

import { scoreTasteTest, TASTE_QUESTIONS } from '@/entities/taste-test';

import {
  encodeAnswers,
  readPersonalResult,
  toTasteJoinPath,
} from './answerParam';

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

describe('readPersonalResult — 옛 규칙 주소도 내 결과로', () => {
  it('지금 규칙과 옛 규칙 타입이 다른 답이면, 두 타입 주소 모두 내 결과로 열린다', () => {
    // 꼬리표만 다른 답 조합을 돌며 두 규칙이 갈리는 첫 답을 찾는다
    let state = 7;
    const rand = () => {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      return state / 2 ** 32;
    };
    for (let n = 0; n < 5000; n++) {
      const answers = TASTE_QUESTIONS.map((q) =>
        Math.floor(rand() * q.options.length)
      );
      const now = scoreTasteTest(answers);
      const old = scoreTasteTest(answers, undefined, 'v1');
      if (!now || !old || now.slug === old.slug) continue;
      const param = encodeAnswers(answers);
      expect(readPersonalResult(param, now.slug)?.slug).toBe(now.slug);
      expect(readPersonalResult(param, old.slug)?.slug).toBe(old.slug);
      return;
    }
    throw new Error('두 규칙이 갈리는 답을 못 찾음');
  });
});

import { describe, expect, it } from 'vitest';

import { toPostLoginPath } from '@/shared/lib/auth/onboardingRedirect';

import { getTypingWork } from '@/entities/typing/content/works';

import { readTypingResume, typingResumeLoginHref } from './typingResume';

const work = getTypingWork('little-prince')!;

describe('필사 결과에서 로그인하고 이어 쓰기', () => {
  it.each(['famous', 'chapter', 'full'] as const)(
    '로그인 전후에 %s 방식과 다음 쪽을 유지한다',
    (mode) => {
      const login = new URL(
        typingResumeLoginHref(work, mode, 1),
        'http://localhost'
      );
      const destination = toPostLoginPath({
        username: 'reader',
        onboardedAt: '2026-12-12',
        next: login.searchParams.get('next'),
      });
      const resumed = new URL(destination, login.origin);
      expect(resumed.pathname).toBe('/typing/little-prince');
      expect(resumed.hash).toBe('#typing-start');
      expect(
        readTypingResume(
          work,
          resumed.searchParams.get('resume') ?? undefined,
          resumed.searchParams.get('sheet') ?? undefined
        )
      ).toEqual({ mode, index: 1 });
    }
  );

  it('잘못된 방식, 다른 방식의 쪽, 중복 파라미터는 기본 시작 화면으로 보낸다', () => {
    expect(
      readTypingResume(work, 'invalid', work.fullSheets[0].key)
    ).toBeNull();
    expect(readTypingResume(work, 'famous', work.fullSheets[0].key)).toBeNull();
    expect(
      readTypingResume(work, ['full', 'famous'], work.fullSheets[0].key)
    ).toBeNull();
    expect(readTypingResume(work, 'full', [work.fullSheets[0].key])).toBeNull();
  });
});

it('진행도 카드에서 돌아오면 계정에서 아직 안 쓴 첫 쪽을 연다', () => {
  expect(
    readTypingResume(work, 'continue', undefined, [work.fullSheets[0].key])
  ).toEqual({ mode: 'full', index: 1 });
});

it.each(['christmas-carol-ko', 'christmas-carol-en'] as const)(
  '가입과 언어 선택 이후에도 %s 다음 쪽을 연다',
  (id) => {
    const carol = getTypingWork(id)!;
    const login = new URL(
      typingResumeLoginHref(carol, 'chapter', 1),
      'https://page0127.com'
    );
    expect(login.searchParams.get('auth_entry')).toBe('typing_progress_login');
    const onboarding = new URL(
      toPostLoginPath({
        username: null,
        onboardedAt: null,
        next: login.searchParams.get('next'),
      }),
      login.origin
    );
    const target = new URL(onboarding.searchParams.get('next')!, login.origin);
    expect(target.searchParams.get('lang')).toBe(carol.lang);
    expect(target.searchParams.get('sheet')).toBe(carol.fullSheets[1].key);
    expect(target.hash).toBe('#typing-start');
  }
);

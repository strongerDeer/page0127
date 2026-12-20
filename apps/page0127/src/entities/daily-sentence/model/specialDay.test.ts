import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  isSentenceTheme,
  resolveSentenceTheme,
  sentenceThemeFor,
} from './specialDay';

describe('sentenceThemeFor', () => {
  it.each([20, 21, 22, 23, 24, 25])(
    '매년 12월 %i일은 크리스마스 테마',
    (day) => {
      expect(sentenceThemeFor(`2026-12-${day}`)).toBe('christmas');
      expect(sentenceThemeFor(`2027-12-${day}`)).toBe('christmas');
    }
  );

  it('1월 1일은 새해 첫 문장', () => {
    expect(sentenceThemeFor('2027-01-01')).toBe('newyear');
    expect(sentenceThemeFor('2027-01-02')).toBeNull();
    expect(sentenceThemeFor('2026-12-31')).toBeNull();
  });

  it('앞뒤 날은 평소 화면', () => {
    expect(sentenceThemeFor('2026-12-19')).toBeNull();
    expect(sentenceThemeFor('2026-12-26')).toBeNull();
    expect(sentenceThemeFor('2026-12-01')).toBeNull();
  });
});

describe('isSentenceTheme', () => {
  it('표에 있는 이름만 통과', () => {
    expect(isSentenceTheme('christmas')).toBe(true);
    expect(isSentenceTheme('newyear')).toBe(true);
    expect(isSentenceTheme('halloween')).toBe(false);
    expect(isSentenceTheme(undefined)).toBe(false);
  });
});

describe('resolveSentenceTheme', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('날짜가 크리스마스면 미리 보기 값과 상관없이 크리스마스', () => {
    vi.stubEnv('VERCEL_ENV', 'production');
    expect(resolveSentenceTheme('2026-12-25')).toBe('christmas');
  });

  it('로컬·스테이징에서는 ?theme=christmas 로 미리 본다', () => {
    vi.stubEnv('VERCEL_ENV', 'preview');
    expect(resolveSentenceTheme('2026-12-01', 'christmas')).toBe('christmas');
    expect(resolveSentenceTheme('2026-12-01', ['christmas'])).toBe('christmas');
    expect(resolveSentenceTheme('2026-12-01', 'nope')).toBeNull();
  });

  it('운영에서는 미리 보기 값을 무시한다', () => {
    vi.stubEnv('VERCEL_ENV', 'production');
    expect(resolveSentenceTheme('2026-12-01', 'christmas')).toBeNull();
  });
});

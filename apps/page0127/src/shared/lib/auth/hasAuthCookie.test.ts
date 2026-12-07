import { describe, expect, it } from 'vitest';

import { AUTH_HINT_SCRIPT } from './hasAuthCookie';

// 인라인 스크립트를 가짜 document 로 실행해 data-auth 표시를 확인한다(브라우저 없이)
const runHint = (cookie: string) => {
  const attrs: Record<string, string> = {};
  const document = {
    cookie,
    documentElement: {
      setAttribute: (k: string, v: string) => {
        attrs[k] = v;
      },
    },
  };
  new Function('document', AUTH_HINT_SCRIPT)(document);
  return attrs['data-auth'];
};

describe('AUTH_HINT_SCRIPT', () => {
  it('Supabase 세션 쿠키(나뉜 조각 포함)가 있으면 data-auth=1', () => {
    expect(runHint('_ga=1; sb-abcd-auth-token=xyz')).toBe('1');
    expect(runHint('sb-abcd-auth-token.0=a; sb-abcd-auth-token.1=b')).toBe('1');
  });

  it('세션 쿠키가 없으면 표시하지 않는다', () => {
    expect(runHint('')).toBeUndefined();
    expect(runHint('hero_variant=b; sb-abcd-code-verifier=v')).toBeUndefined();
  });
});

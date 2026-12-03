import { describe, expect, it } from 'vitest';

import { toFirstImpressionHint } from './FirstImpressionCard';

describe('toFirstImpressionHint', () => {
  it('비회원(홈 맛보기)에겐 가입하면 자세한 리포트를 받는다고 말한다', () => {
    const hint = toFirstImpressionHint('guest');
    expect(hint).toContain('가입하고 받아 보세요');
    expect(hint).toContain('평가한 완독 책 5권');
  });

  it('이미 가입한 사람(온보딩)에겐 가입하라고 하지 않는다', () => {
    const hint = toFirstImpressionHint('member');
    expect(hint).not.toContain('가입');
    expect(hint).toContain('5권');
  });
});

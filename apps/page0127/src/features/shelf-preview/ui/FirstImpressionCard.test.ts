import { describe, expect, it } from 'vitest';

import { toFirstImpressionHint } from './FirstImpressionCard';

describe('toFirstImpressionHint', () => {
  it('비회원(홈 맛보기)에겐 잠긴 리포트에서 무엇이 열리는지 말한다', () => {
    const hint = toFirstImpressionHint('guest');
    expect(hint).toContain('평가한 완독 책 5권');
    expect(hint).toContain('다음에 읽을 책');
  });

  it('이미 가입한 사람(온보딩)에겐 가입하라고 하지 않는다', () => {
    const hint = toFirstImpressionHint('member');
    expect(hint).not.toContain('가입');
    expect(hint).toContain('5권');
  });
});

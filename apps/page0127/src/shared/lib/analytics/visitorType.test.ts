import { afterEach, describe, expect, it, vi } from 'vitest';

import { setGaVisitorType, VISITOR_TYPE_PROPERTY } from './visitorType';

describe('setGaVisitorType', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('로그인 확인 결과로 GA 사용자 속성을 고쳐 단다', () => {
    vi.stubGlobal('location', new URL('https://page0127.com'));
    const gtag = vi.fn();
    vi.stubGlobal('window', { gtag });
    setGaVisitorType(true);
    setGaVisitorType(false);
    expect(gtag).toHaveBeenNthCalledWith(1, 'set', 'user_properties', {
      [VISITOR_TYPE_PROPERTY]: 'member',
    });
    expect(gtag).toHaveBeenNthCalledWith(2, 'set', 'user_properties', {
      [VISITOR_TYPE_PROPERTY]: 'guest',
    });
  });

  it('GA 가 없으면(로컬·미리보기) 조용히 넘어간다', () => {
    vi.stubGlobal('window', {});
    expect(() => setGaVisitorType(true)).not.toThrow();
  });
});

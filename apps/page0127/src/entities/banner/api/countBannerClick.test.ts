import { expect, it, vi } from 'vitest';

import { countBannerClick } from './countBannerClick';

it('배너 이동 중에도 클릭을 보내고 집계 실패는 이동을 막지 않는다', () => {
  const request = vi.fn().mockRejectedValue(new Error('offline'));
  vi.stubGlobal('fetch', request);
  try {
    expect(countBannerClick('abc')).toBeUndefined();
    expect(request).toHaveBeenCalledWith('/api/banners/abc/click', {
      method: 'POST',
      keepalive: true,
    });
  } finally {
    vi.unstubAllGlobals();
  }
});

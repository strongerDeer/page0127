import { expect, it, vi } from 'vitest';

import { observeRestoredWindowOffset } from './windowVirtualScroll';

it('구독 전 이동한 위치를 넘기고 이후 스크롤도 구독하다 해제한다', () => {
  const scrollElement = Object.assign(new EventTarget(), { scrollY: 4500 });
  const instance = {
    scrollElement,
    targetWindow: globalThis,
    options: { isScrollingResetDelay: 150 },
  } as unknown as Parameters<typeof observeRestoredWindowOffset>[0];
  const notify = vi.fn();
  const stop = observeRestoredWindowOffset(instance, notify);
  expect(notify).toHaveBeenCalledWith(4500, false);
  scrollElement.scrollY = 4800;
  scrollElement.dispatchEvent(new Event('scroll'));
  expect(notify).toHaveBeenLastCalledWith(4800, true);
  stop?.();
  scrollElement.dispatchEvent(new Event('scroll'));
  expect(notify).toHaveBeenCalledTimes(2);
});

import { afterEach, expect, it, vi } from 'vitest';

import { observeRoomScriptError } from './roomScriptError';

afterEach(() => vi.unstubAllGlobals());

it('가려진 오류만 한 번 분류하고 원문·URL은 남기지 않는다', () => {
  const clarity = vi.fn();
  const win = Object.assign(new EventTarget(), { clarity });
  vi.stubGlobal('location', new URL('https://page0127.com'));
  vi.stubGlobal('window', win);
  vi.stubGlobal('document', { readyState: 'complete', currentScript: null });
  vi.stubGlobal('HTMLScriptElement', class {});
  const stop = observeRoomScriptError();
  const fire = (message: string, filename = '') =>
    win.dispatchEvent(Object.assign(new Event('error', { cancelable: true }), { message, filename }));
  fire('TypeError');
  expect(clarity).not.toHaveBeenCalled();
  expect(fire('Script error.', 'https://www.clarity.ms/tag/private?x=1')).toBe(true);
  fire('Script error.');
  expect(clarity.mock.calls).toEqual([['set', 'room_script_error', 'complete_clarity']]);
  stop();
  const cleanup = observeRoomScriptError();
  cleanup();
  fire('Script error.');
  expect(clarity).toHaveBeenCalledTimes(1);
});

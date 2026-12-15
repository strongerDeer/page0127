import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import {
  prepareResume,
  rememberCompletion,
  takeCompletion,
} from './guestProgress';

const item = {
  workId: 'little-prince',
  mode: 'full',
  pageKey: '1-0',
  nextKey: '1-1',
  durationMs: 9000,
  typed: '가X다',
  text: '가나다',
} as const;
beforeEach(() => {
  vi.useFakeTimers();
  const store = new Map<string, string>();
  vi.stubGlobal('sessionStorage', {
    setItem: (key: string, value: string) => store.set(key, value),
    getItem: (key: string) => store.get(key),
    removeItem: (key: string) => store.delete(key),
  });
  rememberCompletion(item);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});
it('클릭 전에는 저장하지 않고 같은 작품·방식·도착 쪽에서 한 번만 복원한다', () => {
  const restore = () => takeCompletion(item.workId, item.mode, item.nextKey);
  expect(restore()).toBeNull();
  expect(prepareResume('christmas-carol-en')).toBeNull();
  prepareResume(item.workId);
  expect(takeCompletion(item.workId, 'chapter', item.nextKey)).toBeNull();
  expect(takeCompletion(item.workId, 'full', '1-2')).toBeNull();
  expect(takeCompletion('christmas-carol-ko', 'full', item.nextKey)).toBeNull();
  expect(restore()).toMatchObject({
    pageKey: item.pageKey,
    typed: '가�다',
    durationMs: 9000,
  });
  expect(restore()).toBeNull();
});
it('오래된 결과를 다른 로그인에 붙이지 않는다', () => {
  prepareResume(item.workId);
  vi.advanceTimersByTime(31 * 60_000);
  expect(takeCompletion(item.workId, item.mode, item.nextKey)).toBeNull();
  expect(prepareResume(item.workId)).toBeNull();
});
it('저장소가 막히면 이동만 허용한다', () => {
  vi.stubGlobal('sessionStorage', undefined);
  expect(prepareResume(item.workId)?.nextKey).toBe('1-1');
  expect(takeCompletion(item.workId, item.mode, item.nextKey)).toBeNull();
});

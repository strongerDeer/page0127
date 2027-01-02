import { afterEach, expect, it, vi } from 'vitest';

import { markLibraryChanged, watchLibraryChanges } from './libraryRevision';

afterEach(() => vi.unstubAllGlobals());

function browser() {
  const storage = new Map<string, string>();
  const tab = Object.assign(new EventTarget(), {
    setTimeout,
    clearTimeout,
    localStorage: {
      getItem: (key: string) => storage.get(key),
      setItem: (key: string, value: string) => storage.set(key, value),
    },
  });
  const doc = Object.assign(new EventTarget(), { visibilityState: 'visible' });
  vi.stubGlobal('window', tab);
  vi.stubGlobal('document', doc);
  return { tab, doc, storage };
}

it('다른 창에서 저장한 뒤 돌아오면 한 번 갱신하고, 새 응답이나 단순 화면 전환은 다시 요청하지 않는다', () => {
  const { tab, doc, storage } = browser();
  const refresh = vi.fn();
  const stop = watchLibraryChanges([], refresh);
  doc.visibilityState = 'hidden';
  markLibraryChanged();
  const event = Object.assign(new Event('storage'), {
    key: [...storage.keys()][0],
  });
  tab.dispatchEvent(event);
  expect(refresh).not.toHaveBeenCalled();
  doc.visibilityState = 'visible';
  doc.dispatchEvent(new Event('visibilitychange'));
  tab.dispatchEvent(new Event('pageshow'));
  expect(refresh).toHaveBeenCalledTimes(1);
  stop();
  const stopNext = watchLibraryChanges([], refresh);
  expect(refresh).toHaveBeenCalledTimes(1);
  markLibraryChanged();
  tab.dispatchEvent(event);
  expect(refresh).toHaveBeenCalledTimes(2);
  stopNext();
});

it('책을 수정하고 뒤로 가기로 복원한 이전 목록만 갱신한다', async () => {
  browser();
  const cached: unknown[] = [];
  const refresh = vi.fn();
  watchLibraryChanges(cached, refresh)();
  watchLibraryChanges(cached, refresh)();
  expect(refresh).not.toHaveBeenCalled();
  markLibraryChanged();
  watchLibraryChanges(cached, refresh)();
  const stop = watchLibraryChanges(cached, refresh);
  await new Promise((done) => setTimeout(done, 1));
  stop();
  watchLibraryChanges([], refresh)();
  expect(refresh).toHaveBeenCalledTimes(1);
});

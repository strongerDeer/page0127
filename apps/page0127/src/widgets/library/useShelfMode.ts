import { useState, useSyncExternalStore } from 'react';

export type Shelf = 'completed' | 'reading' | 'want_to_read';
export type Mode = 'spine' | 'feed' | 'list';

const defaults: Record<Shelf, Mode> = {
  completed: 'spine',
  reading: 'list',
  want_to_read: 'spine',
};

// 저장소가 차단되거나 가득 찬 경우에도 현재 창에서는 선택을 유지한다.
const temporary = new Map<string, Mode>();
const changed = 'page0127:shelf-mode-change';

function subscribe(notify: () => void) {
  window.addEventListener('storage', notify);
  window.addEventListener(changed, notify);
  return () => {
    window.removeEventListener('storage', notify);
    window.removeEventListener(changed, notify);
  };
}

function readMode(key: string): Mode | undefined {
  if (temporary.has(key)) return temporary.get(key);
  try {
    const value = window.localStorage.getItem(key);
    if (value === 'spine' || value === 'feed' || value === 'list') return value;
  } catch {
    return undefined;
  }
}

export function useShelfMode(
  viewerId: string | undefined,
  shelf: Shelf,
  collection?: string | null
) {
  const key = `page0127:shelf-mode:${viewerId ?? 'guest'}:${shelf}`;
  const preferred = useSyncExternalStore(
    subscribe,
    () => readMode(key) ?? defaults[shelf],
    () => defaults[shelf]
  );

  // 연간 기록의 목록 링크는 이번 진입에만 적용한다. 직접 고를 때만 저장한다.
  const link =
    collection === 'life' || collection === 'books'
      ? key + ':' + collection
      : null;
  const [entry, setEntry] = useState({ link, selected: false });
  if (entry.link !== link) setEntry({ link, selected: false });
  const mode = link && !entry.selected ? 'list' : preferred;

  function select(next: Mode) {
    try {
      window.localStorage.setItem(key, next);
      temporary.delete(key);
    } catch {
      temporary.set(key, next);
    }
    if (link) setEntry({ link, selected: true });
    window.dispatchEvent(new Event(changed));
  }
  return [mode, select] as const;
}

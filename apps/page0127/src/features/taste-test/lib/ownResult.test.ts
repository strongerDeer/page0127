import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  OWN_RESULTS_KEY,
  readOwnResults,
  rememberOwnResult,
} from './ownResult';

describe('ownResult — 이 브라우저에서 푼 답 표시', () => {
  // 단위 테스트는 node 환경이라 window.localStorage 를 작은 Map 으로 흉내 낸다
  beforeEach(() => {
    const store = new Map<string, string>();
    vi.stubGlobal('window', {
      localStorage: {
        getItem: (k: string) => store.get(k) ?? null,
        setItem: (k: string, v: string) => void store.set(k, v),
      },
    });
  });

  it('적은 답만 내 것으로 읽힌다', () => {
    rememberOwnResult('111121111111');
    expect(readOwnResults()).toEqual(['111121111111']);
  });

  it('같은 답은 한 번만, 최근 것이 앞에, 20개까지', () => {
    for (let i = 0; i < 25; i++) rememberOwnResult(String(i).padStart(12, '0'));
    rememberOwnResult('000000000003');
    const list = readOwnResults();
    expect(list).toHaveLength(20);
    expect(list[0]).toBe('000000000003');
    expect(list.filter((p) => p === '000000000003')).toHaveLength(1);
  });

  it('저장값이 깨져 있어도 빈 목록', () => {
    window.localStorage.setItem(OWN_RESULTS_KEY, '{not json');
    expect(readOwnResults()).toEqual([]);
  });
});

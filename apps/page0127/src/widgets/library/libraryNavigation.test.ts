import { afterEach, expect, it, vi } from 'vitest';

import { resolveLibrarySection, selectLibraryTab } from './libraryNavigation';

afterEach(() => vi.unstubAllGlobals());

it('방문자는 책장과 통계, 주인은 개인 탭까지 사용할 수 있다', () => {
  for (const value of ['taste', 'notes']) {
    expect(resolveLibrarySection(value, false)).toBe('shelf');
    expect(resolveLibrarySection(value, true)).toBe(value);
  }
  expect(resolveLibrarySection('stats', false)).toBe('stats');
  expect(resolveLibrarySection(null, true)).toBe('shelf');
});

it('같은 서재에서는 주소만 바꾸고 새 창 열기와 다른 서재 링크를 가로채지 않는다', () => {
  const location = new URL('https://example.org/me?year=2025');
  const pushState = vi.fn();
  vi.stubGlobal('window', { location, history: { pushState } });
  vi.stubGlobal('document', { getElementById: () => null });
  const target = new URL('/me?section=stats#library-tabs', location);
  const preventDefault = vi.fn();
  const click = (currentTarget: URL, ctrlKey = false) =>
    selectLibraryTab({
      currentTarget,
      preventDefault,
      button: 0,
      ctrlKey,
    } as unknown as Parameters<typeof selectLibraryTab>[0]);
  click(target, true);
  click(new URL('/another', location));
  expect(preventDefault).not.toHaveBeenCalled();
  click(target);
  expect(preventDefault).toHaveBeenCalledOnce();
  expect(pushState).toHaveBeenCalledWith(null, '', target.href);
});

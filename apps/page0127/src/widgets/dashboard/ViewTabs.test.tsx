import { renderToStaticMarkup } from 'react-dom/server';

import { expect, it, vi } from 'vitest';

import { ViewTabs } from './ViewTabs';

vi.mock('@/features/onboarding', () => ({ coachTarget: () => ({}) }));
it('모바일의 연도 선택은 첫 HTML에 있고 선택한 연도와 전체를 구분한다', () => {
  const render = (all: boolean) =>
    renderToStaticMarkup(
      <ViewTabs
        years={[2026, 2025]}
        selectedYear={2025}
        isAllView={all}
        onChange={() => {}}
      />
    );
  expect(render(true)).toMatch(/<select[^>]+aria-label="연도 선택"/);
  expect(render(true)).toMatch(/<option[^>]+selected=""[^>]*>연도별/);
  expect(render(false)).toMatch(/<option[^>]+selected=""[^>]*>2025년/);
});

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
  expect(render(true)).toMatch(
    /<button[^>]+role="combobox"[^>]+aria-label="연도 선택"/
  );
  expect(render(true)).toMatch(/data-slot="select-value"[^>]*>연도별/);
  expect(render(false)).toMatch(/data-slot="select-value"[^>]*>2025년/);
});

it('별도 서재 탭을 선택해도 전체, 연도, 읽고 싶어요 탭을 유지한다', () => {
  const html = renderToStaticMarkup(
    <ViewTabs
      years={[2026, 2025]}
      selectedYear={2025}
      isAllView
      onChange={() => {}}
      wishlistCount={1}
      additionalView={{
        label: '추천받은 인생책',
        count: 57,
        active: true,
        onSelect: () => {},
      }}
    />
  );

  expect(html).toMatch(
    /aria-pressed="true"[^>]*>추천받은 인생책<span[^>]*>57권<\/span><\/button>/
  );
  expect(html).toMatch(/aria-pressed="false"[^>]*>전체<\/button>/);
  expect(html).toMatch(/<button[^>]+role="combobox"[^>]+data-active="false"/);
  expect(html).toMatch(/aria-pressed="false"[^>]*>읽고 싶어요/);
});

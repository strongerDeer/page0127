import { renderToStaticMarkup } from 'react-dom/server';

import { rumConfidence } from '@repo/quality/rum';
import { expect, it } from 'vitest';

import { RouteResults } from './RouteResults';

import type { RumWindow } from '../api/getQualityDashboard';

const render = (rows: [string, number, number][], truncated = false) => {
  const rum: RumWindow = {
    windowDays: 28,
    summaries: [],
    trendMetric: 'lcp',
    trend: [],
    truncated,
    partial: truncated
      ? {
          total: 12000,
          included: 10000,
          oldest: '2026-12-03T11:29:00Z',
          newest: '2026-12-21T02:12:00Z',
        }
      : null,
    routes: rows.map(([route, count, p75]) => ({
      route,
      summary: {
        metric: 'lcp',
        count,
        p75,
        confidence: rumConfidence(count),
        good: 0,
        poor: 0,
        needsImprovement: 0,
      },
    })),
  };
  return renderToStaticMarkup(<RouteResults rum={rum} />);
};

it('표본을 확보한 화면만 판정하고 참고 수치는 느린 순서대로 보여준다', () => {
  const html = render(
    [
      ['/', 30, 1100],
      ['/feed', 10, 2950],
      ['/library/[id]', 18, 4170],
      ['/[username]', 29, 1800],
      ['/blog', 9, 9980],
      ['/blog/[slug]', 17, 500],
    ],
    true
  );
  expect(html).toContain('메인 1.10초 · 양호 (표본 30건)');
  expect(html).toContain('서재 하위 화면 · 라운지');
  const body = html.split('<tbody>')[1].split('</tbody>')[0];
  expect(body).toMatch(/4[.]17초.*2[.]95초.*1[.]10초.*0[.]50초/);
  expect(html).toContain('참고용');
  expect(html).toContain('표본 부족 · 1개 화면');
  expect(html).not.toContain('9.98초');
  expect(html).toContain('최근 수집분만 집계');
  expect(html).toContain('12,000건 중 최근 10,000건');
  expect(html).toContain('2026-12-03 11:29 ~ 2026-12-21 02:12 UTC');
  expect(html).not.toContain('최근 28일');
  expect(html).toContain('화면별 실사용 LCP 도움말');
  expect(html).not.toContain('<details');
});

it.each([
  [2500, '양호'],
  [2501, '개선 필요'],
  [4000, '개선 필요'],
  [4001, '느림'],
] as const)('경계값 %i의 구간을 정확히 표시한다', (ms, label) => {
  const html = render([['/', 30, ms]]);
  expect(html.split('<tbody>')[1]).toContain('>' + label + '<');
  expect(html).toContain(label + ' (표본 30건)');
  if (ms === 2501 || ms === 4001) expect(html).toContain('&gt; ');
});
it('표본이 모자라면 양호 또는 느림 판정을 내리지 않는다', () => {
  const html = render([
    ['/login', 29, 4888],
    ['/about', 1, 8123],
  ]);
  expect(html).toContain('아직 판정할 수 있는 화면이 없어요');
  expect(html).not.toContain('8.12초');
  expect(html).toContain('서비스 소개');
  expect(render([['/feed', 9, 8181]])).not.toContain('<table');
  expect(render([])).toContain('수집된 표본이 없습니다');
  expect(renderToStaticMarkup(<RouteResults rum={null} />)).toContain(
    '불러오지 못했습니다'
  );
});

it('판정 가능한 화면만 양호 기준 초과 건수에 넣는다', () => {
  const html = render([
    ['/', 30, 2000],
    ['/feed', 31, 2800],
    ['/login', 16, 4300],
  ]);
  expect(html).toContain(
    '표본이 충분한 2개 화면 중 1개가 양호 기준을 넘었어요'
  );
});

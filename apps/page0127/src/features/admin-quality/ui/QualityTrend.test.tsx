import { renderToStaticMarkup } from 'react-dom/server';

import { describe, expect, it } from 'vitest';

import { QualityTrend } from './QualityTrend';

import type { TrendPayload } from '../lib/metrics';

const trend = (count: number): TrendPayload => {
  const weeks = Array.from(
    { length: count },
    (_, index) => `12/${String(index + 1).padStart(2, '0')}`
  );
  const perf = [{ page: 'home', values: weeks.map(() => 85) }];
  const metrics = { perf, lcp: [], lcpReal: [], weight: [], cls: [] };
  return {
    weeks,
    pages: ['home'],
    urls: {},
    mobile: metrics,
    desktop: metrics,
  };
};

describe('품질 추세 기간', () => {
  it('기본으로 최근 8회만 그리고 이전 기록을 볼 수 있게 한다', () => {
    const html = renderToStaticMarkup(<QualityTrend data={trend(10)} />);

    expect(html).toContain('최근 8회');
    expect(html).toContain('최근 10회');
    expect(html).not.toContain('>12/02</text>');
    expect(html).toContain('>12/03</text>');
    expect(html).toContain('>12/10</text>');
  });

  it('8회 이하라면 기간 선택 없이 있는 날짜를 모두 그린다', () => {
    const html = renderToStaticMarkup(<QualityTrend data={trend(8)} />);

    expect(html).not.toContain('aria-label="추세 범위"');
    expect(html).toContain('>12/01</text>');
  });
});

import { renderToStaticMarkup } from 'react-dom/server';

import { describe, expect, it } from 'vitest';

import { VisitorSplitCards } from './VisitorSplitCards';

describe('VisitorSplitCards', () => {
  it('GA 가 나눴으면 손님·블로그 손님을 그대로 보이고 근사 표시는 없다', () => {
    const html = renderToStaticMarkup(
      <VisitorSplitCards
        date='2026-12-23'
        memberDau={4}
        split={{
          mode: 'exact',
          total: 25,
          guest: 22,
          unknown: 0,
          blog: 12,
          blogGuest: 11,
        }}
      />
    );
    expect(html).toContain('회원');
    expect(html).toContain('손님');
    expect(html).toContain('22');
    expect(html).toContain('11');
    expect(html).not.toContain('≈');
  });

  it('근사면 ≈ 와 측정기준 등록 안내를 보인다', () => {
    const html = renderToStaticMarkup(
      <VisitorSplitCards
        date='2026-12-23'
        memberDau={4}
        split={{
          mode: 'approx',
          total: 25,
          guest: 21,
          unknown: 0,
          blog: 12,
          blogGuest: null,
        }}
      />
    );
    expect(html).toContain('≈');
    expect(html).toContain('visitor_type');
  });

  it('GA 를 못 받으면 회원 DAU 만 보이고 나머지는 — ', () => {
    const html = renderToStaticMarkup(
      <VisitorSplitCards date='2026-12-23' memberDau={4} split={null} />
    );
    expect(html).toContain('4');
    expect(html).toContain('GA 를 불러오지 못했어요');
  });
});

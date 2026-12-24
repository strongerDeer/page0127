import { renderToStaticMarkup } from 'react-dom/server';

import { describe, expect, it } from 'vitest';

import { VisitorSplitLine } from './VisitorSplitLine';

/** 태그를 빼고 글자만 — 숫자·구분점이 어떤 순서로 읽히는지 본다 */
const text = (html: string) => html.replace(/<[^>]+>/g, '');

describe('VisitorSplitLine (DAU 카드 밑줄)', () => {
  it('GA 가 나눴으면 손님·블로그 손님·전체를 ≈ 없이', () => {
    const t = text(
      renderToStaticMarkup(
        <VisitorSplitLine
          split={{
            mode: 'exact',
            total: 25,
            guest: 22,
            unknown: 0,
            blog: 12,
            blogGuest: 11,
          }}
        />
      )
    );
    expect(t).toContain('손님 22');
    expect(t).toContain('블로그 손님 11');
    expect(t).toContain('전체 25');
    expect(t).not.toContain('≈');
  });

  it('근사면 손님에 ≈, 블로그는 손님 대신 본 사람 전체 수 — 빈 칸(—)은 없다', () => {
    const t = text(
      renderToStaticMarkup(
        <VisitorSplitLine
          split={{
            mode: 'approx',
            total: 5,
            guest: 4,
            unknown: 0,
            blog: 2,
            blogGuest: null,
          }}
        />
      )
    );
    expect(t).toContain('손님 ≈4');
    expect(t).toContain('블로그 2');
    expect(t).toContain('전체 5');
    expect(t).not.toContain('—');
  });

  it('근사일 때 이유는 title 로만 — 카드 밑에 긴 안내 문단을 늘어놓지 않는다', () => {
    const html = renderToStaticMarkup(
      <VisitorSplitLine
        split={{
          mode: 'approx',
          total: 5,
          guest: 4,
          unknown: 0,
          blog: 2,
          blogGuest: null,
        }}
      />
    );
    expect(html).toContain('title="');
    expect(html).toContain('visitor_type');
  });

  it('GA 를 못 받으면 한 줄 안내', () => {
    const t = text(renderToStaticMarkup(<VisitorSplitLine split={null} />));
    expect(t).toContain('손님 숫자를 못 불러왔어요');
  });
});

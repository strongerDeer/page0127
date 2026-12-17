import { renderToStaticMarkup } from 'react-dom/server';

import { describe, expect, it } from 'vitest';

import { SearchQueryTable } from './SearchQueryTable';

const row = {
  query: '등장인물',
  impressions: 4,
  clicks: 1,
  ctr: 0.25,
  position: 19.5,
};

describe('SearchQueryTable', () => {
  it.each([
    [1, true],
    [4, true],
    [5, false],
    [6, false],
  ])(
    '노출이 %i회일 때 표본 부족 표시가 %s이고 기존 순위를 표시한다',
    (impressions, hasLabel) => {
      const html = renderToStaticMarkup(
        <SearchQueryTable
          rows={[{ ...row, impressions }]}
          showLowImpressionLabel
        />
      );

      expect(html.includes('>표본 부족</span>')).toBe(hasLabel);
      expect(html).toContain('약 2페이지');
      expect(html).toContain('19.5위');
      expect(html).toContain('5회 미만');
    }
  );

  it('노출이 0회면 예상 위치를 대시로 두고 표본 부족 표시를 생략한다', () => {
    const html = renderToStaticMarkup(
      <SearchQueryTable
        rows={[{ ...row, impressions: 0 }]}
        showLowImpressionLabel
      />
    );

    expect(html).toContain('>—</td>');
    expect(html).not.toContain('>표본 부족</span>');
    expect(html).not.toContain('약 2페이지');
  });

  it('노출이 적고 순위가 미상이면 예상 위치는 대시로 표시한다', () => {
    const html = renderToStaticMarkup(
      <SearchQueryTable rows={[{ ...row, position: 0 }]} showLowImpressionLabel />
    );

    expect(html).toContain('>—<span');
    expect(html).toContain('>표본 부족</span>');
    expect(html).not.toContain('약 0페이지');
  });

  it('표본 부족 표시를 사용하지 않는 화면에는 기존 안내만 표시한다', () => {
    const html = renderToStaticMarkup(<SearchQueryTable rows={[row]} />);

    expect(html).not.toContain('표본 부족');
    expect(html).not.toContain('5회 미만');
    expect(html).toContain('약 2페이지');
  });
});

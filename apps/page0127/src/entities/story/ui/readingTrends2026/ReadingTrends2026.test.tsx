import { renderToStaticMarkup } from 'react-dom/server';

import { describe, expect, it } from 'vitest';

import { ReadingTrends2026 } from './ReadingTrends2026';
import { readReadingTrendsDraft } from './readingTrendsDraft';

describe('2026 독서 트렌드 1편', () => {
  it('uses the special layout only for the 2026 report and its explicit body marker', () => {
    const body =
      '[[독서트렌드2026-v23]]\n\n[[문단:1]]\n첫 문장\n\n다음 문장\n\n[[문단:2]]\n둘째 문단';
    expect(readReadingTrendsDraft('reading-trends-2026', body)).toEqual({
      1: '첫 문장\n\n다음 문장',
      2: '둘째 문단',
    });
    expect(
      readReadingTrendsDraft('reading-trends-2026', '기존 본문')
    ).toBeNull();
    expect(readReadingTrendsDraft('reading-trends-2025', body)).toBeNull();
  });

  it('serves the approved content and initial control state in HTML', () => {
    const report = renderToStaticMarkup(
      <ReadingTrends2026 title='2026 독서 트렌드' prose={{}} />
    );
    expect(report).toContain('<h1>2026 독서 트렌드</h1>');
    for (const id of ['lists', 'millie', 'age', 'common', 'picks', 'sources']) {
      expect(report).toContain(`id="${id}"`);
    }
    for (const id of ['panel-kyobo', 'panel-yes24', 'panel-aladin']) {
      expect(report).toMatch(new RegExp(`id="${id}"[^>]* hidden=""`));
    }
    const grids = [
      ...report.matchAll(/<div class="tiles12">([\s\S]*?)<\/div>/g),
    ];
    expect(grids.map(([, tiles]) => tiles.match(/<i /g)?.length)).toEqual([
      100, 100, 100,
    ]);
    expect(report).toContain('밀리의서재 『프로젝트 헤일메리』 오디오북</a>');
    expect(report).toContain(
      '오디오북 카드 두 곳도 예스24 종이책 표지를 사용했어요.'
    );
    expect(report).not.toContain(
      '밀리의서재 『프로젝트 헤일메리』 오디오북 표지'
    );
    expect(report).toContain('안녕이라 그랬어');
    expect(report).not.toContain('data:image');
    expect(report).not.toContain('image.millie.co.kr');
  });

  it('renders edited prose as safe Markdown and leaves the surrounding data intact', () => {
    const report = renderToStaticMarkup(
      <ReadingTrends2026
        title='2026 독서 트렌드'
        prose={{
          1: '고친 **문장**\n\n<script>alert(1)</script>\n\n[위험한 링크](javascript:alert%281%29)',
        }}
      />
    );
    expect(report).toContain('고친 <strong>문장</strong>');
    expect(report).not.toContain('<script');
    expect(report).not.toContain('javascript:');
    expect(report).toContain('id="waffle14"');
  });
});

import { renderToStaticMarkup } from 'react-dom/server';

import { describe, expect, it } from 'vitest';

import { ReadingTrends2026 } from './ReadingTrends2026';
import {
  readReadingTrendsDraft,
  updateReadingTrendsParagraph,
} from './readingTrendsDraft';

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

  it('offers the title and all 36 prose positions to the inline editor only', () => {
    const fields: (string | number)[] = [];
    const report = renderToStaticMarkup(
      <ReadingTrends2026
        title='2026 독서 트렌드'
        prose={{ 1: '', 8: '고친 **강조**', 24: '고친 링크 대상' }}
        renderTextField={({ field, display }) => {
          fields.push(field);
          return <div data-edit-field={field}>{display}</div>;
        }}
      />
    );
    expect(fields).toEqual([
      'title',
      ...Array.from({ length: 36 }, (_, i) => i + 1),
    ]);
    expect(report).not.toContain('[[문단:');
    expect(report).toContain('<strong>강조</strong>');
    expect(report).toContain('id="goethe"');
    expect(report).toContain('id="sources"');
  });

  it('round-trips paragraph changes without rewriting neighboring prose or deleting empty positions', () => {
    const slug = 'reading-trends-2026';
    const first =
      '[[독서트렌드2026-v23]]\r\n\r\n[[문단:1]]\r\n원래 문장\r\n\r\n';
    const middle =
      '[[문단:2]]\r\n[출처](#sources)와 **강조**  \r\n줄바꿈\r\n\r\n';
    const last = '[[문단:3]]\r\n마지막 문단';
    const body = first + middle + last;
    expect(
      updateReadingTrendsParagraph(
        body,
        2,
        '[출처](#sources)와 **강조**  \n줄바꿈'
      )
    ).toBe(body);
    const edited = updateReadingTrendsParagraph(
      body,
      2,
      '새 [출처](#sources)와 **강조**  \n줄바꿈'
    );
    expect(edited).toBe(
      first +
        '[[문단:2]]\r\n새 [출처](#sources)와 **강조**  \r\n줄바꿈\r\n\r\n' +
        last
    );
    const emptied = updateReadingTrendsParagraph(edited, 2, '');
    expect(emptied).toBe(first + '[[문단:2]]\r\n\r\n\r\n' + last);
    expect(readReadingTrendsDraft(slug, emptied)).toEqual({
      1: '원래 문장',
      2: '',
      3: '마지막 문단',
    });
    const pasted = updateReadingTrendsParagraph(
      emptied,
      2,
      '고친 문장\n[[문단:3]]\n고친 끝'
    );
    expect(readReadingTrendsDraft(slug, pasted)).toEqual({
      1: '원래 문장',
      2: '고친 문장\n\\[[문단:3]]\n고친 끝',
      3: '마지막 문단',
    });
    expect(
      readReadingTrendsDraft(
        slug,
        updateReadingTrendsParagraph(body, 4, '추가 글')
      )?.[4]
    ).toBe('추가 글');
  });
});

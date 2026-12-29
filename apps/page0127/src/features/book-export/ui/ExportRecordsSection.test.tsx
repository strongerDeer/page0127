import { renderToStaticMarkup } from 'react-dom/server';

import { describe, expect, it } from 'vitest';

import {
  ExportBeforeDeletion,
  ExportRecordsSection,
} from './ExportRecordsSection';

describe('독서 기록 다운로드', () => {
  it('탈퇴 확인은 아이디 확인과 별개인 네이티브 첨부 링크를 제공한다', () => {
    const html = renderToStaticMarkup(<ExportBeforeDeletion />);
    expect(html).toMatch(/^<details\s/);
    expect(html.match(/<details[^>]*>/)?.[0]).not.toMatch(/\sopen(?:=|\s|>)/);
    expect(html).toContain('탈퇴 전 독서 기록 내보내기');
    expect(html).toContain('내보내기 옵션 접기');
    expect(html).toContain('lucide-download');
    expect(html).not.toContain('lucide-chevron-down');
    expect(html).toContain('CSV로 받기');
    expect(html).toContain('Markdown으로 받기');
    expect(html).toContain('비공개 책도 포함돼요');
    expect(
      html.match(/download="" target="_blank" rel="noopener noreferrer"/g)
    ).toHaveLength(2);
    expect(html).toContain('href="/api/books/export?format=csv"');
    expect(html).toContain('href="/api/books/export?format=md"');
    expect(html).not.toContain('<button');
  });

  it('삭제를 요청한 뒤에는 다운로드를 새로 시작할 수 없다', () => {
    const html = renderToStaticMarkup(<ExportBeforeDeletion disabled />);
    expect(html).not.toContain('href=');
    expect(html.match(/type="button"/g)).toHaveLength(2);
    expect(html.match(/disabled=""/g)).toHaveLength(2);
  });

  it('설정 화면은 형식을 구분해 기존 첨부 링크로 연결한다', () => {
    const html = renderToStaticMarkup(<ExportRecordsSection />);
    expect(html).toContain('href="/api/books/export?format=csv"');
    expect(html).toContain('href="/api/books/export?format=md"');
    expect(html).toContain('aria-label="CSV로 받기"');
    expect(html).toContain('aria-label="Markdown으로 받기"');
  });
});

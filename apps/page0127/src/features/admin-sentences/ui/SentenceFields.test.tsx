import { renderToStaticMarkup } from 'react-dom/server';

import { describe, expect, it, vi } from 'vitest';

import { SentenceFields } from './SentenceFields';

import type { AdminSentence } from '../api/getAdminSentences';

vi.mock('./BookPicker', () => ({ BookPicker: () => null }));

const sentence: AdminSentence = {
  id: 'example',
  text: '문장',
  book_title: '제목',
  author: null,
  translator: null,
  page: null,
  isbn: null,
  cover_image: null,
  rights_note: null,
  theme: 'newyear',
  is_active: true,
  created_at: '2026-12-29',
  draw_count: 0,
};

describe('문장 묶음 선택기', () => {
  it.each([
    [undefined, '평소', ''],
    [{ ...sentence, theme: null }, '평소', ''],
    [sentence, '새해 (1월 첫 뽑기에만 나와요)', 'newyear'],
  ] as const)(
    '추가·수정 시 %s에 맞는 표시와 제출값을 유지한다',
    (initial, label, value) => {
      const html = renderToStaticMarkup(
        <form>
          <SentenceFields initial={initial} />
        </form>
      );
      expect(html).toContain('aria-label="묶음"');
      expect(html).toContain(label);
      expect(html.match(/name="theme"/g)).toHaveLength(1);
      expect(html).toContain(`name="theme" value="${value}"`);
    }
  );
});

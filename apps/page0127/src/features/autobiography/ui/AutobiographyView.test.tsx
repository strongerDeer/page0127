import { renderToStaticMarkup } from 'react-dom/server';

import { describe, expect, it } from 'vitest';

import { buildAutobiographyFacts } from '@/entities/autobiography/model/buildFacts';
import { toAutobiographyContent } from '@/entities/autobiography/model/content';

import { AutobiographyView } from './AutobiographyView';

import type {
  AutobiographyBook,
  ReadingAutobiography,
} from '@/entities/autobiography/model/types';

const base: Omit<AutobiographyBook, 'id' | 'title' | 'completed_date'> = {
  isbn: '',
  author: '양귀자',
  category: '국내도서-소설/시/희곡',
  rating: 5,
  is_life_book: false,
  completed_year: null,
  one_line_review: null,
  cover_image: null,
  provider_item_id: null,
  created_at: '2026-01-01T00:00:00Z',
};

const facts = buildAutobiographyFacts([
  { ...base, id: '1', isbn: 'm', title: '모순', completed_date: '2024-10-12' },
  {
    ...base,
    id: '2',
    isbn: 'm',
    title: '모순',
    rating: 3,
    completed_date: '2026-02-05',
    one_line_review: '남주 찾기',
  },
  {
    ...base,
    id: '3',
    isbn: 'n',
    title: '나는 소망한다 내게 금지된 것을',
    completed_date: '2025-06-01',
  },
])!;

const content = toAutobiographyContent(
  {
    title: '같은 책이 다르게 읽히기까지',
    lead: '여는 글',
    chapters: [2024, 2025, 2026].map((year) => ({
      year,
      title: `${year}년 장`,
      paragraphs: [`${year}년 본문`],
      turning_point_key: year === 2026 ? 'B3' : null,
      turning_point_note: year === 2026 ? '5점이 3점이 된 책' : null,
    })),
    author_notes: [{ author: '양귀자', note: '두 권 모두 5점' }],
    closing: '맺음',
  },
  facts
)!;

const autobiography: ReadingAutobiography = {
  id: 'a',
  user_id: 'u',
  edition_year: 2026,
  facts,
  content,
  books_count: facts.totalCount,
  analysis_model: 'test',
  cost_in_cents: 1,
  created_at: '2026-11-29T00:00:00Z',
};

describe('AutobiographyView', () => {
  const html = renderToStaticMarkup(
    <AutobiographyView autobiography={autobiography} />
  );

  it('장마다 숫자 칩은 장부에서, 글은 AI 답에서 그린다', () => {
    expect(html).toContain('같은 책이 다르게 읽히기까지');
    expect(html).toContain('제1장 · 2024');
    expect(html).toContain('제3장 · 2026');
    expect(html).toContain('2026년 본문');
  });

  it('다시 읽은 책은 별점 변화로, 한줄평은 그대로 인용한다', () => {
    expect(html).toContain('모순 (2회독)');
    expect(html).toContain('5 → 3점');
    expect(html).toContain('남주 찾기');
    expect(html).toContain('이 장의 전환점');
  });

  it('작가 흐름은 AI 한 줄이 있으면 그 글을 쓴다', () => {
    expect(html).toContain('두 권 모두 5점');
  });
});

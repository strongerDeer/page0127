import { renderToStaticMarkup } from 'react-dom/server';

import { describe, expect, it } from 'vitest';

import { createTestBook } from '@/entities/book/model/createTestBook';

import { LibraryBalance } from './LibraryBalance';

describe('LibraryBalance', () => {
  it('전체 보기에서 가린 책은 빼고 주인의 비공개 책은 센다', () => {
    const html = renderToStaticMarkup(
      <LibraryBalance
        books={[
          createTestBook(),
          createTestBook({ is_public: false }),
          createTestBook({ is_masked: true }),
        ]}
      />
    );
    expect(html).toContain('지금까지 독서 균형');
    expect(html).toContain('완독 2권');
  });

  it('연도마다 재독을 합친 뒤 전년과 비교한다', () => {
    const books = [
      createTestBook({ isbn: 'same', completed_date: '2025-09-01' }),
      createTestBook({ isbn: 'same', completed_date: '2026-01-01' }),
      createTestBook({ isbn: 'same', completed_date: '2026-02-01' }),
      createTestBook({ category: '에세이', completed_date: '2026-03-01' }),
      createTestBook({ is_masked: true, completed_date: '2026-04-01' }),
    ];
    const html = renderToStaticMarkup(
      <LibraryBalance books={books} year={2026} currentYear={2026} />
    );
    expect(html).toContain('2026 독서 균형');
    expect(html).toContain('완독 2권');
    expect(html).toContain('작년보다 1개 분야 넓어졌어요');
  });
});

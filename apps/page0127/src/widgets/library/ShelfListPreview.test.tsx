import { renderToStaticMarkup } from 'react-dom/server';

import { expect, it } from 'vitest';

import { createTestBook } from '@/entities/book/model/createTestBook';

import { ShelfListPreview } from './ShelfListPreview';

it('책장 미리보기에는 공개된 책 링크만 남기고 표지나 검색 UI를 만들지 않는다', () => {
  const books = [
    createTestBook({ id: 'shown', title: '공개된 책' }),
    createTestBook({ id: 'private', title: '숨긴 제목', is_public: false }),
    createTestBook({ id: 'masked', title: '가린 제목', is_masked: true }),
    createTestBook({
      id: 'review',
      title: '검수 중',
      catalog_review_status: 'pending',
    }),
  ];
  const html = renderToStaticMarkup(
    <ShelfListPreview
      title='서재'
      books={books}
      bookHref={(b) => '/reader/' + b.id + '/info'}
    />
  );
  expect(html).toContain('href="/reader/shown/info"');
  expect(html).toContain('공개된 책');
  expect(html).not.toMatch(
    /private|masked|review|숨긴 제목|가린 제목|검수 중|<img|<input/
  );
});

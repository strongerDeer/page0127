import { renderToReadableStream } from 'react-dom/server';

import { expect, it } from 'vitest';

import { createTestBook } from '@/entities/book/model/createTestBook';

import { RecommendedBooksShelf } from './RecommendedBooksShelf';

import type { RecommendedEntry } from './model/recommendedShelf';

it('추천 책의 얇은 판본에는 그림 폭과 다른 링크 폭을 예약하지 않는다', async () => {
  const book = createTestBook({
    spine_image: '/scan.png',
    shelf_spine: { aspect: 0.05 },
    shelf_height_mm: 210,
  });
  const volume: RecommendedEntry['editions'][number] = {
    ...book,
    href: '/books/info/thin-spine',
    is_public: true,
    is_life_book: false,
    rating: null,
    read_count: 1,
  };
  const stream = await renderToReadableStream(
    <RecommendedBooksShelf
      sharePath='/page0127?year=recommendations'
      entries={Promise.resolve([{ ...volume, rank: 1, editions: [volume] }])}
    />
  );
  await stream.allReady;
  const html = await new Response(stream).text();
  expect(html).toContain('href="/books/info/thin-spine"');
  expect(html).toContain('--volume-width:10.15px');
  expect(html).not.toContain('--item-width:24px');
});

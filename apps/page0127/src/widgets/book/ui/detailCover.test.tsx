import { renderToStaticMarkup } from 'react-dom/server';

import { BookCover } from '@repo/ui';
import { expect, it } from 'vitest';

import { toCoverSource } from '@/entities/book/model/coverSource';

import { DETAIL_COVER_SIZES, preloadDetailCover } from './detailCover';

const Cover = ({ image }: { image: string | null }) => {
  const book = { cover_image: image };
  preloadDetailCover(book);
  return (
    <BookCover
      {...toCoverSource(book)}
      title='책'
      size='full'
      sizes={DETAIL_COVER_SIZES}
      priority
      large
    />
  );
};
it.each([
  'https://image.yes24.com/goods/13137546/XL',
  'https://test.supabase.co/cover.jpg',
])('표지 요청과 같은 사본을 한 번만 우선 로드한다 (%s)', (image) => {
  const html = renderToStaticMarkup(<Cover image={image} />);
  expect(html.match(/rel="preload"/g)).toHaveLength(1);
  expect(html).toMatch(/<link [^>]*fetchpriority="high"/i);
  expect(html).toMatch(/<img [^>]*fetchpriority="high"/i);
  const attrs = html.match(/<img [^>]*>/i)?.[0] ?? '';
  const srcSet = attrs.match(/srcset="([^"]+)"/i)?.[1];
  if (srcSet) {
    expect(html.toLowerCase()).toContain(
      ('imagesrcset="' + srcSet + '"').toLowerCase()
    );
    expect(html.toLowerCase()).toContain('imagesizes="200px"');
  } else expect(html).toContain('href="' + image + '"');
});
it('대체 조판이면 미리 요청하지 않는다', () => {
  expect(renderToStaticMarkup(<Cover image={null} />)).not.toContain(
    'rel="preload"'
  );
});

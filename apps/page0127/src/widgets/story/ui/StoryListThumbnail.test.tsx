import { renderToStaticMarkup } from 'react-dom/server';

import { expect, it } from 'vitest';

import { StoryListThumbnail } from './StoryListThumbnail';

it('목록의 원격 장식 이미지를 첫 HTML에서 요청하지 않는다', () => {
  const html = renderToStaticMarkup(
    <StoryListThumbnail
      src='https://example.supabase.co/storage/v1/object/public/story-images/cover.webp'
      width={840}
      height={840}
      alt=''
      aria-hidden='true'
    />
  );
  expect(html).toBe('');
});

it('서비스의 정적 썸네일은 첫 HTML에서도 지연 이미지로 표시한다', () => {
  const html = renderToStaticMarkup(
    <StoryListThumbnail
      src='/images/stories/card.webp'
      width={320}
      height={320}
      alt=''
      aria-hidden='true'
    />
  );
  expect(html).toContain('src="/images/stories/card.webp"');
  expect(html).toContain('loading="lazy"');
  expect(html).not.toContain('rel="preload"');
});

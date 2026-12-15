import { renderToStaticMarkup } from 'react-dom/server';

import { expect, it, vi } from 'vitest';

import { StoryLinkBanner } from './StoryLinkBanner';

import type Link from 'next/link';
import type { ComponentProps } from 'react';

vi.mock('next/link', () => ({
  default: ({ children, href, prefetch }: ComponentProps<typeof Link>) => (
    <a href={String(href)} data-prefetch={String(prefetch)}>
      {children}
    </a>
  ),
}));

it('책 이야기 카드는 처음부터 링크로 보이고 글 사전 로딩은 사용자 조작까지 미룬다', () => {
  const html = renderToStaticMarkup(
    <StoryLinkBanner
      href='/blog/reading'
      story={{
        title: '이야기 제목',
        description: '',
        kind: 'review',
        leadStat: null,
        mapImage: null,
        mapCards: [],
        shareImage: null,
        coverImage: null,
        coverPosition: 'center',
      }}
    />
  );
  expect(html).toContain('href="/blog/reading"');
  expect(html).toContain('이야기 제목');
  expect(html).toContain('data-prefetch="false"');
});

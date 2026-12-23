import { renderToStaticMarkup } from 'react-dom/server';

import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import Page, { metadata } from './page';

const { getPublishedStories } = vi.hoisted(() => ({
  getPublishedStories: vi.fn(),
}));
vi.mock('@/entities/story/server', () => ({ getPublishedStories }));
vi.mock('@/entities/book-calendar/server', () => ({
  getPublishedBookEvents: async () => [
    {
      id: 'exhibition-one',
      kind: 'exhibition',
      title: '읽기의 기술',
      link_url:
        'https://www.mmca.go.kr/exhibitions/exhibitionsDetail.do?exhFlag=1&exhId=202601160002037',
      starts_on: '2026-11-27',
      ends_on: '2027-04-11',
      is_published: true,
      poster_url: null,
    },
  ],
}));
vi.mock('@/widgets/StandaloneShell', () => ({
  StandaloneShell: ({ children }: { children: React.ReactNode }) => children,
}));
vi.mock('@/shared/lib/analytics/TrackView', () => ({ TrackView: () => null }));

beforeEach(() => vi.setSystemTime(new Date('2026-12-23T12:00:00Z')));
afterEach(() => vi.useRealTimers());

it('does not display a draft review link or one on a failed lookup', async () => {
  for (const result of [[], new Error('offline')]) {
    if (result instanceof Error)
      getPublishedStories.mockRejectedValueOnce(result);
    else getPublishedStories.mockResolvedValueOnce(result);
    const html = renderToStaticMarkup(
      await Page({ searchParams: Promise.resolve({ k: 'exhibition' }) })
    );
    expect(html).toContain('읽기의 기술');
    expect(html).not.toContain('관람 후기');
  }
});

it('displays the published review in both calendar views and sets OG dimensions', async () => {
  getPublishedStories.mockResolvedValue([
    {
      id: 'd1cc50fe-1d5c-4f8f-abce-ee82357bc67b',
      slug: 'ways-of-reading',
      coverImage: null,
    },
  ]);
  for (const v of ['list', 'calendar']) {
    const html = renderToStaticMarkup(
      await Page({
        searchParams: Promise.resolve({ k: 'exhibition', v, m: '2026-12' }),
      })
    );
    expect(html).toContain('/blog/ways-of-reading');
  }
  expect(metadata.openGraph?.images).toEqual([
    {
      url: '/images/book-calendar-og.png',
      width: 1200,
      height: 630,
      alt: '책 달력',
    },
  ]);
});

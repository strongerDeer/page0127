import { renderToStaticMarkup } from 'react-dom/server';

import { expect, it, vi } from 'vitest';

import AdminStoriesPage from './page';

vi.mock('@/features/admin-analytics/api/getMetricSnapshots', () => ({
  getLatestBlogIndex: async () => null,
}));
vi.mock('@/features/admin-analytics/api/getSearchTrend', () => ({
  getBlogSearch: async () => ({
    status: 'ok',
    bySlug: new Map([
      ['a', { impressions: 15, clicks: 1, ctr: null, position: null }],
    ]),
  }),
}));
vi.mock('@/features/admin-analytics/api/getStoryViews', () => ({
  getStoryViews: async () => ({
    status: 'ok',
    bySlug: new Map([['b', { views: 31, users: 21 }]]),
  }),
}));
vi.mock('@/features/admin-analytics/api/getSiteStoryViews', () => ({
  getSiteStoryViews: async () => ({
    status: 'ok',
    started: '2026-12-20',
    counts: { one: 11 },
  }),
}));
vi.mock('@/features/admin-stories/api/getAdminStories', () => ({
  getAdminStories: async () => [
    {
      id: 'one',
      title: '첫 번째 글',
      slug: 'a',
      updatedAt: '2026-12-19',
      isPublished: true,
    },
    {
      id: 'two',
      title: '두 번째 글',
      slug: 'b',
      updatedAt: '2026-12-20',
      isPublished: true,
    },
  ],
}));
vi.mock('@/features/admin-stories/api/getMapRequests', () => ({
  getMapRequests: async () => [],
}));
vi.mock('@/features/admin-stories/api/getStoryEngagement', () => ({
  getStoryEngagement: async () => new Map(),
}));
vi.mock('@/features/admin-stories/api/setMapProduction', () => ({
  setMapProduction: vi.fn(),
}));
vi.mock('@/features/admin-stories/ui/StorySort', () => ({
  StorySort: () => null,
}));
vi.mock('@/widgets/admin/ui/PeriodPicker', () => ({
  PeriodPicker: () => null,
}));
vi.mock('@/entities/story', () => ({
  formatStoryShortDate: (date: string) => date,
}));
it('사이트 조회, GA4 국내 조회·방문자와 검색 노출을 나란히 표시하고 정렬을 구분한다', async () => {
  const html = async (sort: string) =>
    renderToStaticMarkup(
      await AdminStoriesPage({ searchParams: Promise.resolve({ sort }) })
    );
  const site = await html('site');
  expect(site).toContain('사이트 조회 11회');
  expect(site).toContain('사이트 조회 0회');
  expect(site).toContain('GA4 국내 조회 · 방문자 31회 · 21명');
  expect(site).toContain('노출 15');
  expect(site.indexOf('첫 번째 글')).toBeLessThan(site.indexOf('두 번째 글'));
  const ga = await html('views');
  expect(ga.indexOf('두 번째 글')).toBeLessThan(ga.indexOf('첫 번째 글'));
});

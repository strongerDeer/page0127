import { expect, it, vi } from 'vitest';

import { parseDateRange } from '@/shared/lib/admin/dateRange';

import { getSiteStoryViews } from '../api/getSiteStoryViews';
import { storyViewLabels } from './siteStoryViews';

const rpc = vi.hoisted(() => vi.fn());
vi.mock('@/shared/config/supabase/admin', () => ({
  createAdminClient: () => ({ rpc }),
}));
vi.mock('@/shared/lib/admin/assertAdmin', () => ({ assertAdmin: vi.fn() }));
const ga = {
  status: 'ok' as const,
  bySlug: new Map([['slug', { views: 7, users: 4 }]]),
};
it('같은 기간의 0, 수집 전, 통신 장애를 구분하고 GA4를 독립 표시한다', async () => {
  const range = parseDateRange({}, new Date('2026-12-21T00:00:00Z'));
  const read = async () =>
    storyViewLabels(await getSiteStoryViews(range), ga, 'id', 'slug');
  rpc.mockResolvedValue({ data: { counts: {}, started: range.to } });
  expect(await read()).toEqual({ site: '0회', ga: '7회 · 4명' });
  expect(rpc).toHaveBeenCalledWith('read_story_views', {
    p_from: range.from,
    p_to: range.to,
  });
  rpc.mockResolvedValue({ data: { counts: {}, started: '2027-01-01' } });
  expect((await read()).site).toBe('수집 전');
  rpc.mockRejectedValue(new Error());
  expect(await read()).toEqual({ site: '조회 불가', ga: '7회 · 4명' });
  const site = {
    status: 'ok' as const,
    started: range.from,
    counts: { id: 3 },
  };
  expect(storyViewLabels(site, { status: 'error' }, 'id', 'slug')).toEqual({
    site: '3회',
    ga: '조회 불가',
  });
  expect(storyViewLabels(site, ga, 'id', 'other').ga).toBe('0회 · 0명');
});

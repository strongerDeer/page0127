import { beforeEach, expect, it, vi } from 'vitest';

import { GET } from './route';

const { viewer, profile, shareData, goalCard } = vi.hoisted(() => ({
  viewer: vi.fn(),
  profile: vi.fn(),
  shareData: vi.fn(),
  goalCard: vi.fn(),
}));
vi.mock('@/shared/lib/auth/getCurrentUser', () => ({ getCurrentUser: viewer }));
vi.mock('@/shared/config/supabase/server', () => ({
  createClient: async () => 'session-client',
}));
vi.mock('@/entities/profile/api/getProfile', () => ({ getProfile: profile }));
vi.mock('@/entities/book/api/getPublicShelfSummary', () => ({
  getPublicShelfSummary: shareData,
}));
vi.mock('@/widgets/public-library/model/goalStory', () => ({
  toGoalStoryProps: goalCard,
}));
vi.mock('@/widgets/public-library/api/resolveStoryShelf', () => ({
  resolveStoryCovers: async () => [],
}));
vi.mock('@/shared/lib/og/loadImage', () => ({
  loadAvatarSrc: async () => null,
}));
vi.mock('@/shared/lib/og/StoryCard', () => ({ StoryCard: () => null }));
vi.mock('@/shared/lib/og/render', () => ({
  PRIVATE_IMAGE_CACHE_CONTROL: 'private, no-store',
  renderOg: (_element: unknown, _size: unknown, cacheControl: string) =>
    new Response('image', { headers: { 'Cache-Control': cacheControl } }),
}));

const read = () =>
  GET(new Request('http://example.test/reader/goal-story'), {
    params: Promise.resolve({ username: 'reader' }),
  });

beforeEach(() => {
  vi.resetAllMocks();
  shareData.mockResolvedValue({ yearBooks: 12, books: [] });
  goalCard.mockReturnValue({});
});

it('denies anonymous viewers and other members before loading any image source', async () => {
  viewer.mockResolvedValueOnce(null).mockResolvedValueOnce({ id: 'follower' });
  profile.mockResolvedValueOnce({ username: 'other' });
  for (const attempt of [await read(), await read()]) {
    expect(attempt.status).toBe(404);
    expect(attempt.headers.get('cache-control')).toBe('private, no-store');
  }
  expect(shareData).not.toHaveBeenCalled();
});

it('lets the owner generate a download from their own goal without shared HTTP caching', async () => {
  const readingGoal = { year: 2027, target: 12 };
  viewer.mockResolvedValue({ id: 'owner' });
  profile.mockResolvedValue({
    id: 'owner',
    username: 'reader',
    reading_goal: readingGoal,
    library_is_private: true,
  });
  const response = await read();
  expect(response.status).toBe(200);
  expect(response.headers.get('cache-control')).toBe('private, no-store');
  expect(shareData).toHaveBeenCalledWith('owner', 'session-client');
  expect(goalCard.mock.calls[0][0]).toMatchObject({
    readingGoal,
    yearBooks: 12,
  });
});

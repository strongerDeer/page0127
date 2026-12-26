import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { inspectBlogIndex } from './blogIndex';

vi.mock('server-only', () => ({}));
vi.mock('@/shared/config/supabase/admin', () => ({
  createAdminClient: () => ({
    from: () => ({
      select: () => ({
        eq: async () => ({ data: [{ slug: 'brahms' }], error: null }),
      }),
    }),
  }),
}));
vi.mock('@/shared/lib/google/serviceAccount', () => ({
  getCachedGoogleAccessToken: async () => 'test-token',
}));

const now = new Date('2026-12-25T15:20:00Z');

beforeEach(() => {
  vi.stubEnv('SEARCH_CONSOLE_SITE_URL', 'sc-domain:example.com');
  vi.stubEnv('NEXT_PUBLIC_SITE_URL', 'https://example.com');
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('inspectBlogIndex', () => {
  it('recovers when a retried Google inspection succeeds', async () => {
    const request = vi
      .fn()
      .mockResolvedValueOnce(new Response('Internal error', { status: 500 }))
      .mockResolvedValueOnce(
        Response.json({
          inspectionResult: { indexStatusResult: { verdict: 'PASS' } },
        })
      );
    vi.stubGlobal('fetch', request);

    const result = await inspectBlogIndex(now);

    expect(request).toHaveBeenCalledTimes(2);
    expect(result.items.brahms?.verdict).toBe('PASS');
    expect(result.failed).toEqual([]);
  });

  it.each([
    [500, 2],
    [403, 1],
  ])('reports a persisting inspection failure (%i)', async (status, count) => {
    const request = vi.fn(async () => new Response('Error', { status }));
    vi.stubGlobal('fetch', request);
    vi.spyOn(console, 'error').mockImplementation(() => {});

    const result = await inspectBlogIndex(now);

    expect(request).toHaveBeenCalledTimes(count);
    expect(result.items).toEqual({});
    expect(result.failed).toEqual(['brahms']);
  });
});

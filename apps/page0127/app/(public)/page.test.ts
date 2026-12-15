import { afterEach, expect, it, vi } from 'vitest';

import Home from './page';

vi.mock('server-only', () => ({}));
vi.mock('next/headers', () => ({ cookies: async () => new Map() }));
vi.mock('next/cache', () => ({ unstable_cache: (load: unknown) => load }));
vi.mock('@/shared/lib/auth/getCurrentUser', () => ({
  getCurrentUser: async () => null,
}));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it('홈에 띠지가 있어도 이전 배너용 인기 도서 표지는 조회하지 않는다', async () => {
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_URL', 'https://example.supabase.co');
  vi.stubEnv('NEXT_PUBLIC_SUPABASE_ANON_KEY', 'anon');
  vi.stubEnv('HERO_AB', 'off');
  const paths: string[] = [];
  vi.stubGlobal('fetch', async (input: RequestInfo | URL) => {
    const path = new URL(input instanceof Request ? input.url : input).pathname;
    paths.push(path);
    if (path.endsWith('/hero_slides')) {
      return Response.json([
        { id: 'winter', audience: 'all', belt_style: 'custom' },
      ]);
    }
    return Response.json([]);
  });

  await Home({ searchParams: Promise.resolve({}) });
  expect(paths).toContain('/rest/v1/hero_slides');
  expect(paths).toContain('/rest/v1/cover_themes');
  expect(paths).not.toContain('/rest/v1/rpc/get_most_read_books');
});

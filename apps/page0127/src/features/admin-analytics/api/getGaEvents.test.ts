import { afterEach, expect, it, vi } from 'vitest';

import { assertAdmin } from '@/shared/lib/admin/assertAdmin';
import { parseDateRange } from '@/shared/lib/admin/dateRange';

import { getGaEvents } from './getGaEvents';

vi.mock('@/shared/lib/admin/assertAdmin', () => ({ assertAdmin: vi.fn() }));
vi.mock('@/shared/lib/google/serviceAccount', () => ({
  getCachedGoogleAccessToken: vi.fn().mockResolvedValue('test-token'),
  missingGoogleConfig: () => [],
}));
vi.mock('next/cache', () => ({ unstable_cache: (load: unknown) => load }));
vi.mock('@/shared/lib/admin/getAdminUserIds', () => ({
  getAdminUserIds: async () => [],
}));
vi.mock('@/shared/config/supabase/admin', () => ({
  createAdminClient: () => ({
    from: () => ({
      select: () => ({
        gte: () => ({ lt: () => ({ count: 3, error: null }) }),
      }),
    }),
  }),
}));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it('가입 이벤트와 버튼 위치만 GA에서 조회하고 DB 가입 수도 유지한다', async () => {
  vi.stubEnv('GA4_PROPERTY_ID', 'test');
  const reports: string[][] = [];
  vi.stubGlobal('fetch', async (_url: string, { body }: { body: string }) => {
    const { dimensions } = JSON.parse(body) as {
      dimensions: { name: string }[];
    };
    reports.push(dimensions.map(({ name }) => name));
    return Response.json({ rows: [] });
  });
  const range = parseDateRange(
    { range: '7d' },
    new Date('2027-01-02T05:00:00Z')
  );
  const result = await getGaEvents(range);

  expect(assertAdmin).toHaveBeenCalledOnce();
  expect(reports).toEqual([['eventName'], ['customEvent:location']]);
  expect(result).toMatchObject({
    status: 'ok',
    dbSignups: { current: 3, previous: 3 },
    ctaLocations: [],
    selectedCtaLocations: [],
  });
  expect(result).not.toHaveProperty('heroAb');
});

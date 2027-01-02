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
const db = vi.hoisted(() => ({
  excluded: vi.fn(async (): Promise<string[]> => ['excluded']),
  filters: vi.fn().mockReturnThis(),
  not: vi.fn().mockReturnThis(),
  page: vi.fn(),
}));
vi.mock('@/shared/lib/admin/getAdminUserIds', () => ({
  getAdminUserIds: db.excluded,
  toInFilter: (ids: string[]) => '(' + ids.join(',') + ')',
}));
vi.mock('@/shared/config/supabase/admin', () => ({
  createAdminClient: () => ({
    from: () => ({
      select: () => ({
        eq: db.filters,
        not: db.not,
        in: vi.fn().mockReturnThis(),
        gte: vi.fn().mockReturnThis(),
        lt: vi.fn().mockReturnThis(),
        order: vi.fn().mockReturnThis(),
        range: db.page,
        count: 3,
        error: null,
      }),
    }),
  }),
}));

afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

it('가입 이벤트와 버튼 위치만 GA에서 조회하고 DB 가입 수도 유지한다', async () => {
  vi.stubEnv('GA4_PROPERTY_ID', 'test');
  db.page
    .mockResolvedValueOnce({
      data: [{ id: 'person', onboarded_at: '2027-01-01T01:00Z' }],
      error: null,
    })
    .mockResolvedValueOnce({
      data: [
        { user_id: 'person', created_at: '2027-01-01T02:00Z' },
        { user_id: 'person', created_at: '2027-01-01T03:00Z' },
      ],
      error: null,
    });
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
  expect(db.excluded).toHaveBeenCalledWith({ strict: true });
  expect(db.filters).toHaveBeenCalledWith('is_demo', false);
  expect(db.filters).toHaveBeenCalledWith('is_test', false);
  expect(db.not).toHaveBeenCalledWith('id', 'in', '(excluded)');
  expect(JSON.stringify(result)).not.toContain('person');
  expect(reports).toEqual([['eventName'], ['customEvent:location']]);
  expect(result).toMatchObject({
    status: 'ok',
    dbSignups: { current: 3, previous: 3 },
    progress: {
      current: { completed: 1, firstBook: 1 },
      previous: { completed: 0, firstBook: 0 },
    },
    ctaLocations: [],
    selectedCtaLocations: [],
  });
  expect(result).not.toHaveProperty('heroAb');
});

it('제외 계정 조회가 실패해도 GA는 남기고 DB는 0명으로 표시하지 않는다', async () => {
  vi.stubEnv('GA4_PROPERTY_ID', 'test');
  vi.stubGlobal('fetch', async () => Response.json({ rows: [] }));
  db.excluded.mockRejectedValueOnce(new Error('unavailable'));
  const result = await getGaEvents(
    parseDateRange({ range: '7d' }, new Date('2027-01-02T05:00:00Z'))
  );
  expect(result).toMatchObject({
    status: 'ok',
    progress: null,
    dbSignups: null,
  });
  expect(db.page).not.toHaveBeenCalled();
});

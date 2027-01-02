import { expect, it, vi } from 'vitest';

import { getRoomSnapshot } from './getRoomSnapshot';

const maybeSingle = vi.hoisted(() => vi.fn());
vi.mock('server-only', () => ({}));
vi.mock('@/shared/config/supabase/admin', () => ({
  createAdminClient: () => ({
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle }) }) }),
  }),
}));

it('omits legacy room previews that may contain goal numbers', async () => {
  maybeSingle.mockResolvedValueOnce({
    data: { snapshot_key: 'v4-abc', snapshot_at: '2027-01-03T00:00:00Z' },
  });
  expect(await getRoomSnapshot('owner')).toEqual({ key: null, urls: null });
});

it('retains the request-time permission route for updated room previews', async () => {
  maybeSingle.mockResolvedValueOnce({
    data: { snapshot_key: 'v5-abc', snapshot_at: '2027-01-03T00:00:00Z' },
  });
  const snapshot = await getRoomSnapshot('owner');
  expect(snapshot.key).toBe('v5-abc');
  expect(snapshot.urls?.wide).toMatch(/^\/api\/room-snapshot\/owner\/wide\?v=/);
});

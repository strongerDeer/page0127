import { beforeEach, expect, it, vi } from 'vitest';

import { GET } from './route';

const rpc = vi.hoisted(() => vi.fn());
vi.mock('@/shared/config/supabase/server', () => ({
  createClient: async () => ({ rpc }),
}));

const ownerId = '10000000-0000-0000-0000-000000000001';
const read = (id = ownerId) =>
  GET(new Request('http://example.test'), {
    params: Promise.resolve({ ownerId: id }),
  });

beforeEach(() => rpc.mockReset());

it('gives denied and revoked viewers the same empty, request-only response', async () => {
  rpc
    .mockResolvedValueOnce({ data: { goalPercent: 42 }, error: null })
    .mockResolvedValueOnce({ data: null, error: null });
  expect(await (await read()).json()).toEqual({ goalPercent: 42 });
  const revoked = await read();
  expect(await revoked.json()).toBeNull();
  expect(revoked.headers.get('cache-control')).toBe('private, no-store');
  expect(revoked.headers.get('vary')).toBe('Cookie');
  expect(rpc).toHaveBeenCalledTimes(2);
  expect(rpc).toHaveBeenCalledWith('get_library_progress', {
    p_owner: ownerId,
  });
});

it('allows only the two numeric summaries and hides unexpected metadata', async () => {
  rpc.mockResolvedValueOnce({
    data: {
      goalPercent: 0,
      target: 30,
      bingo: { size: 3, lines: 2, titles: ['private title'] },
      pastGoals: [23],
    },
  });
  expect(await (await read()).json()).toEqual({
    goalPercent: 0,
    bingo: { size: 3, lines: 2 },
  });
  expect((await read('bad')).status).toBe(404);
  rpc.mockResolvedValueOnce({ error: new Error('DB unavailable') });
  const unavailable = await read();
  expect(unavailable.status).toBe(503);
  expect(await unavailable.json()).toBeNull();
});

import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { POST } from './route';

const rpc = vi.hoisted(() => vi.fn());
vi.mock('@/shared/config/supabase/admin', () => ({
  createAdminClient: () => ({ rpc }),
}));
const id = crypto.randomUUID(),
  key = crypto.randomUUID();
function post(headers: Record<string, string> = {}) {
  return POST(
    new Request('https://page0127.com/api/stories/' + id + '/views', {
      method: 'POST',
      headers: {
        origin: 'https://page0127.com',
        'user-agent': 'Mozilla/5.0 Safari',
        'x-story-view': key,
        ...headers,
      },
    }),
    { params: Promise.resolve({ id }) }
  );
}
beforeEach(() => {
  rpc.mockReset();
  vi.stubEnv('VERCEL_ENV', 'production');
});
afterEach(() => vi.unstubAllEnvs());
it('중복 제거 키와 글 ID만 보낸다', async () => {
  rpc.mockResolvedValue({ error: null });
  expect((await post()).status).toBe(204);
  expect(rpc).toHaveBeenCalledWith('record_story_view', {
    p_story_id: id,
    p_event_id: key,
  });
  rpc.mockRejectedValue(new Error());
  expect((await post()).status).toBe(503);
});
it('봇, 프리페치, 다른 출처, 미리보기 및 잘못된 키를 무시한다', async () => {
  for (const [name, v] of [
    ['user-agent', 'Googlebot'],
    ['purpose', 'prefetch'],
    ['sec-purpose', 'prerender'],
    ['rsc', '1'],
    ['origin', 'https://example.org'],
    ['x-story-view', 'bad'],
  ])
    await post({ [name]: v });
  vi.stubEnv('VERCEL_ENV', 'preview');
  await post();
  expect(rpc).not.toHaveBeenCalled();
});

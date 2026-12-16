import { NextRequest } from 'next/server';

import { beforeEach, expect, it, vi } from 'vitest';

import { BINGO_COOKIE } from '@/entities/reader-bingo/moments';

import { POST } from './route';
const mocks = vi.hoisted(() => ({ user: vi.fn(), rpc: vi.fn() }));
vi.mock('@/shared/lib/auth/getCurrentUser', () => ({
  getCurrentUser: mocks.user,
}));
vi.mock('@/shared/config/supabase/admin', () => ({
  createAdminClient: () => ({ rpc: mocks.rpc }),
}));
const visitor = '10000000-0000-4000-8000-000000000001';
const submit = (extra = {}, cookie = visitor) =>
  POST(
    new NextRequest('http://localhost/api/book-bingo', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: BINGO_COOKIE + '=' + cookie,
      },
      body: JSON.stringify({
        version: 1,
        revision: 1,
        selection: 3,
        download: null,
        ...extra,
      }),
    })
  );
beforeEach(() => {
  vi.clearAllMocks();
  mocks.user.mockResolvedValue(null);
  mocks.rpc.mockResolvedValue({ error: null });
});
it('클라이언트의 회원 여부 주장을 무시하고 브라우저 식별값은 해시만 저장한다', async () => {
  expect((await submit({ guest: false })).status).toBe(204);
  expect(mocks.rpc).toHaveBeenCalledWith(
    'record_bingo_event',
    expect.objectContaining({
      p_guest: true,
      p_visitor: expect.stringMatching(/^[a-f0-9]{64}$/),
    })
  );
  mocks.user.mockResolvedValue({ id: 'member' });
  await submit({ guest: true });
  expect(mocks.rpc).toHaveBeenLastCalledWith(
    'record_bingo_event',
    expect.objectContaining({ p_guest: false })
  );
});
it('잘못된 값과 체험 계정은 통계에서 제외한다', async () => {
  for (const invalid of [
    { selection: -1 },
    { version: 0 },
    { revision: 1.1 },
    { selection: 65536 },
    { download: 'bad' },
  ])
    expect((await submit(invalid)).status).toBe(400);
  expect((await submit({}, '')).status).toBe(400);
  mocks.user.mockResolvedValue({ app_metadata: { demo: true } });
  await submit();
  expect(mocks.rpc).not.toHaveBeenCalled();
});

it('허용된 유입 분류만 저장하고 방문과 초기화를 구분한다', async () => {
  expect((await submit({ selection: null, source: 'threads' })).status).toBe(
    204
  );
  expect(mocks.rpc).toHaveBeenCalledWith(
    'record_bingo_event',
    expect.objectContaining({ p_source: 'threads', p_selection: null })
  );
  expect((await submit({ selection: 0 })).status).toBe(204);
  expect(mocks.rpc).toHaveBeenLastCalledWith(
    'record_bingo_event',
    expect.objectContaining({ p_source: 'other', p_selection: 0 })
  );
  expect((await submit({ selection: null, download: visitor })).status).toBe(
    400
  );
  expect((await submit({ source: 'https://untrusted.example' })).status).toBe(
    400
  );
  expect(mocks.rpc).toHaveBeenCalledTimes(2);
});

it('스레드에서만 형식이 유효한 게시글 코드를 전달한다', async () => {
  for (const [source, post, expected] of [
    ['threads', 'a0123456789f', 'a0123456789f'],
    ['threads', '친구이름', null],
    ['banner', 'a0123456789f', null],
  ]) {
    await submit({ source, post });
    expect(mocks.rpc).toHaveBeenLastCalledWith(
      'record_bingo_event',
      expect.objectContaining({ p_post: expected })
    );
  }
});

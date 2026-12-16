import { beforeEach, expect, it, vi } from 'vitest';

import { GET, PUT } from './route';

const { user, table } = vi.hoisted(() => ({
  user: vi.fn(),
  table: {
    insert: vi.fn().mockReturnThis(),
    update: vi.fn().mockReturnThis(),
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    maybeSingle: vi.fn(),
  },
}));
vi.mock('@/shared/lib/auth/getCurrentUser', () => ({ getCurrentUser: user }));
vi.mock('@/shared/config/supabase/server', () => ({
  createClient: () => ({ from: () => table }),
}));
const game = { size: 3, boards: { 3: Array(9).fill(null) } };
function req(body?: unknown) {
  return new Request('http://localhost/api/reading-bingo', {
    method: body ? 'PUT' : 'GET',
    headers: { 'x-bingo-owner': 'me', 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}
beforeEach(() => {
  vi.clearAllMocks();
  user.mockResolvedValue({ id: 'me' });
});
it('세션과 화면의 소유자가 다르면 읽기와 쓰기를 모두 거절한다', async () => {
  for (const who of [null, { id: 'other' }]) {
    user.mockResolvedValue(who);
    expect((await GET(req())).status).toBe(403);
    expect((await PUT(req({ revision: 0, game }))).status).toBe(403);
  }
  expect(table.maybeSingle).not.toHaveBeenCalled();
});
it('체험 계정은 저장하지 않는다', async () => {
  user.mockResolvedValue({ id: 'me', app_metadata: { demo: true } });
  expect(await (await GET(req())).json()).toEqual({ demo: true });
  expect((await PUT(req({ revision: 0, game }))).status).toBe(403);
});
it('빈 계정과 조회 오류를 구별하고 잘못된 게임을 거절한다', async () => {
  table.maybeSingle
    .mockResolvedValueOnce({ data: null, error: null })
    .mockResolvedValueOnce({ error: { code: 'bad' } });
  expect(await (await GET(req())).json()).toEqual({ revision: 0, game: null });
  expect((await GET(req())).status).toBe(503);
  expect((await PUT(req({ revision: 0, game: {} }))).status).toBe(400);
});
it('초기 저장 충돌과 동시 수정에 409로 응답하고 소유자와 이전 버전을 검사한다', async () => {
  table.maybeSingle
    .mockResolvedValueOnce({ error: { code: '23505' } })
    .mockResolvedValueOnce({ data: null })
    .mockResolvedValueOnce({ data: { revision: 3 } });
  expect((await PUT(req({ revision: 0, game }))).status).toBe(409);
  expect(table.insert).toHaveBeenCalledWith({
    game,
    revision: 1,
    user_id: 'me',
    edition: 2027,
  });
  expect((await PUT(req({ revision: 1, game }))).status).toBe(409);
  expect(table.eq).toHaveBeenCalledWith('user_id', 'me');
  expect(table.eq).toHaveBeenCalledWith('revision', 1);
  expect(await (await PUT(req({ revision: 2, game }))).json()).toEqual({
    revision: 3,
  });
});

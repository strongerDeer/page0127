import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { GET, PUT } from './route';

const { user, table } = vi.hoisted(() => ({
  user: vi.fn(),
  table: {
    insert: vi.fn().mockReturnThis(),
    update: vi.fn().mockReturnThis(),
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    order: vi.fn().mockReturnThis(),
    limit: vi.fn(),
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
    body: body
      ? JSON.stringify({ edition: 2027, ...(body as object) })
      : undefined,
  });
}
beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2027-12-31T14:59:59Z'));
  user.mockResolvedValue({ id: 'me' });
  table.limit.mockResolvedValue({ data: [], error: null });
});
afterEach(() => {
  vi.useRealTimers();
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
  expect(await (await GET(req())).json()).toMatchObject({ demo: true });
  expect((await PUT(req({ revision: 0, game }))).status).toBe(403);
});
it('빈 계정과 조회 오류를 구별하고 잘못된 게임을 거절한다', async () => {
  table.maybeSingle
    .mockResolvedValueOnce({ data: null, error: null })
    .mockResolvedValueOnce({ error: { code: 'bad' } });
  expect(await (await GET(req())).json()).toMatchObject({
    edition: 2027,
    history: [],
    revision: 0,
    game: null,
  });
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
// 2026-12-24 HJ: 빙고는 연도가 아니라 판 단위. 언제 열어도 같은 판(2027 칸)이다.
it('날짜와 상관없이 같은 판을 열고 완료한 빙고 기록을 함께 준다', async () => {
  const done = [
    {
      id: 7,
      board_key: '3',
      size: 3,
      started_on: '2026-12-24',
      finished_on: '2027-03-02',
      board: [],
    },
  ];
  for (const now of [
    '2026-12-24T03:00:00Z',
    '2027-12-31T15:00:00Z',
    '2031-06-01T00:00:00Z',
  ]) {
    vi.setSystemTime(new Date(now));
    table.maybeSingle.mockResolvedValueOnce({ data: { revision: 3, game } });
    table.limit.mockResolvedValueOnce({ data: done, error: null });
    const url = new Request(req().url + '?year=2020', {
      headers: req().headers,
    });
    expect(await (await GET(url)).json()).toEqual({
      edition: 2027,
      history: done,
      revision: 3,
      game,
    });
  }
  expect(table.eq).toHaveBeenCalledWith('edition', 2027);
  expect(table.limit).toHaveBeenCalledWith(30);
  table.limit.mockResolvedValueOnce({ error: { code: 'bad' } });
  table.maybeSingle.mockResolvedValueOnce({ data: null });
  expect((await GET(req())).status).toBe(503);
});
it('예전 탭이 다른 연도 칸에 저장하려 하면 새로 고치도록 409를 준다', async () => {
  for (const edition of [2026, 2028]) {
    expect((await PUT(req({ edition, revision: 0, game }))).status).toBe(409);
  }
  expect(table.insert).not.toHaveBeenCalled();
  vi.setSystemTime(new Date('2030-01-01T00:00:00Z'));
  table.maybeSingle.mockResolvedValueOnce({ data: { revision: 5 } });
  expect((await PUT(req({ revision: 4, game }))).status).toBe(200);
  expect(table.eq).toHaveBeenCalledWith('edition', 2027);
});
it('열어둔 판에 같은 완독이 동시에 반영되면 서버에서 저장한 버전을 돌려준다', async () => {
  const same = { ...game, auto: { seen: [], queues: { 3: [] } } };
  table.maybeSingle
    .mockResolvedValueOnce({ data: null })
    .mockResolvedValueOnce({ data: { revision: 3, game: same } });
  const res = await PUT(req({ revision: 2, game: same }));
  expect(res.status).toBe(200);
  expect(await res.json()).toEqual({ revision: 3 });
});

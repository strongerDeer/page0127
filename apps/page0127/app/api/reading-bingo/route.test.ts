import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { GET, PUT } from './route';

const { user, table } = vi.hoisted(() => ({
  user: vi.fn(),
  table: {
    insert: vi.fn().mockReturnThis(),
    update: vi.fn().mockReturnThis(),
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    lt: vi.fn().mockReturnThis(),
    order: vi.fn(),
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
    years: [],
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
it('한국 시간 12월에만 내년 판을 따로 열고 두 판을 각각 저장한다', async () => {
  const upcoming = new Request(req().url + '?year=2028', {
    headers: req().headers,
  });
  const save = (edition: number) => PUT(req({ edition, revision: 0, game }));
  vi.setSystemTime(new Date('2027-11-30T14:59:59Z'));
  expect((await GET(upcoming)).status).toBe(400);
  expect((await save(2028)).status).toBe(409);
  expect(table.insert).not.toHaveBeenCalled();
  vi.setSystemTime(new Date('2027-11-30T15:00:00Z'));
  table.maybeSingle
    .mockResolvedValueOnce({ data: null })
    .mockResolvedValueOnce({ data: null })
    .mockResolvedValueOnce({ data: { revision: 1 } })
    .mockResolvedValueOnce({ data: { revision: 1 } });
  expect(await (await GET(req())).json()).toMatchObject({
    currentYear: 2027,
    edition: 2027,
    nextYear: 2028,
  });
  expect(await (await GET(upcoming)).json()).toMatchObject({
    currentYear: 2027,
    edition: 2028,
    nextYear: 2028,
    revision: 0,
  });
  for (const edition of [2027, 2028]) {
    expect((await save(edition)).status).toBe(200);
    expect(table.insert).toHaveBeenLastCalledWith(
      expect.objectContaining({ edition })
    );
  }
  expect((await save(2029)).status).toBe(409);
});
it('첫해 12월에는 2027년 하나만 미리 열고 1월에도 저장한 판을 이어 쓴다', async () => {
  vi.setSystemTime(new Date('2026-11-30T14:59:59Z'));
  expect((await GET(req())).status).toBe(400);
  vi.setSystemTime(new Date('2026-11-30T15:00:00Z'));
  table.maybeSingle
    .mockResolvedValueOnce({ data: { revision: 3, game } })
    .mockResolvedValueOnce({ data: { revision: 3, game } });
  expect(await (await GET(req())).json()).toEqual({
    currentYear: 2026,
    nextYear: 2027,
    edition: 2027,
    years: [],
    revision: 3,
    game,
  });
  expect((await PUT(req({ edition: 2026, revision: 0, game }))).status).toBe(
    409
  );
  vi.setSystemTime(new Date('2026-12-31T15:00:00Z'));
  expect(await (await GET(req())).json()).toEqual({
    currentYear: 2027,
    edition: 2027,
    years: [],
    revision: 3,
    game,
  });
});
it('한국 시간 새해 자정부터 새 판을 열고 지난 판은 읽기만 허용한다', async () => {
  vi.setSystemTime(new Date('2027-12-31T15:00:00Z'));
  table.order.mockResolvedValue({ data: [{ edition: 2027 }], error: null });
  table.maybeSingle
    .mockResolvedValueOnce({ data: null })
    .mockResolvedValueOnce({ data: { revision: 4, game } })
    .mockResolvedValueOnce({ data: null });
  const year = (n: number) =>
    new Request(req().url + '?year=' + n, { headers: req().headers });
  expect(await (await GET(req())).json()).toEqual({
    currentYear: 2028,
    edition: 2028,
    years: [2027],
    revision: 0,
    game: null,
  });
  expect(await (await GET(year(2027))).json()).toMatchObject({
    currentYear: 2028,
    edition: 2027,
    game,
    revision: 4,
  });
  expect((await GET(year(2027))).status).toBe(404);
  expect((await GET(year(2029))).status).toBe(400);
  expect((await GET(year(2026))).status).toBe(400);
  expect((await PUT(req({ edition: 2027, game, revision: 4 }))).status).toBe(
    409
  );
  expect(table.update).not.toHaveBeenCalled();
  expect(table.insert).not.toHaveBeenCalled();
  expect(table.lt).toHaveBeenCalledWith('edition', 2028);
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

import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { createTestBook } from '@/entities/book/model/createTestBook';

import {
  nextMission,
  restartBoard,
  startMission,
  syncCompletions,
  verifyMarks,
} from '@/widgets/library/bingo/autoFill';
import { type Game, tilesFor } from '@/widgets/library/bingo/board';

import { GET, PUT } from './route';

const { user, table, getMyBooks } = vi.hoisted(() => ({
  user: vi.fn(),
  getMyBooks: vi.fn(),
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
vi.mock('@/entities/book/api/getMyBooks', () => ({ getMyBooks }));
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
  table.maybeSingle.mockReset();
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2027-12-31T14:59:59Z'));
  user.mockResolvedValue({ id: 'me' });
  getMyBooks.mockResolvedValue([]);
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
    .mockResolvedValueOnce({ data: { revision: 1, game } })
    .mockResolvedValueOnce({ data: null })
    .mockResolvedValueOnce({ data: { revision: 2, game } })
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
  table.maybeSingle
    .mockResolvedValueOnce({ data: { revision: 4, game } })
    .mockResolvedValueOnce({ data: { revision: 5 } });
  expect((await PUT(req({ revision: 4, game }))).status).toBe(200);
  expect(table.eq).toHaveBeenCalledWith('edition', 2027);
});
it('열어둔 판에 같은 완독이 동시에 반영되면 서버에서 저장한 버전을 돌려준다', async () => {
  const same = { ...game, auto: { seen: [], queues: { 3: [] } } };
  table.maybeSingle
    .mockResolvedValueOnce({ data: { revision: 2, game } })
    .mockResolvedValueOnce({ data: null })
    .mockResolvedValueOnce({ data: { revision: 3, game: same } });
  const res = await PUT(req({ revision: 2, game: same }));
  expect(res.status).toBe(200);
  expect(await res.json()).toEqual({ revision: 3 });
});

const books = Array.from({ length: 9 }, (_, index) =>
  createTestBook({
    id: 'book-' + index,
    isbn: 'edition-' + index,
    user_id: 'me',
    title: '책 ' + index,
    status: 'completed',
    completed_date: '2027-12-31',
  })
);
const tiles = tilesFor(books, 'me');
const draft: Game = {
  ...game,
  mode: 'challenge',
  challenge: [tiles[0], ...Array(8).fill(null)],
};

function putFrom(before: Game, after: Game) {
  table.maybeSingle.mockResolvedValueOnce({
    data: { revision: 1, game: before },
  });
  return PUT(req({ revision: 1, game: after }));
}

it('시작 전에는 편집할 수 있고 시작 후 0권이어도 고정, 위치 이동과 빈칸 수동 추가를 거절한다', async () => {
  const active = startMission(draft, [], 'me');
  const changes = [
    [{ ...tiles[0], pinned: true }, ...Array(8).fill(null)],
    [null, tiles[0], ...Array(7).fill(null)],
    [tiles[0], tiles[1], ...Array(7).fill(null)],
  ];
  for (const challenge of changes) {
    const response = await putFrom(active, { ...active, challenge });
    expect(response.status).toBe(409);
  }
  expect(table.update).not.toHaveBeenCalled();
  table.maybeSingle
    .mockResolvedValueOnce({ data: { revision: 1, game: draft } })
    .mockResolvedValueOnce({ data: { revision: 2 } });
  expect(
    (await PUT(req({ revision: 1, game: { ...draft, challenge: changes[0] } })))
      .status
  ).toBe(200);
});

it('서재 완독 자동 채우기, 단계 전환 및 새로 시작은 저장한다', async () => {
  const active = startMission(draft, [], 'me');
  getMyBooks.mockResolvedValue(books);
  const completed = syncCompletions(active, books, 'me');
  const next = nextMission(completed, []);
  expect(next.challenge).toHaveLength(16);
  for (const [before, after] of [
    [active, completed],
    [completed, next],
    [active, restartBoard(active, [])],
  ]) {
    table.maybeSingle
      .mockResolvedValueOnce({ data: { revision: 1, game: before } })
      .mockResolvedValueOnce({ data: { revision: 2 } });
    expect((await PUT(req({ revision: 1, game: after }))).status).toBe(200);
  }
});

it('오래된 화면에서 다른 모드나 크기를 동시에 시작하는 저장 요청은 거절한다', async () => {
  for (const key of ['4', 'challenge']) {
    const duplicate = {
      ...draft,
      boards: { ...draft.boards, 4: Array(16).fill(null) },
      auto: { seen: [], queues: { 3: [], [key]: [] } },
    };
    for (const revision of [0, 1])
      expect((await PUT(req({ revision, game: duplicate }))).status).toBe(409);
  }
  expect(table.insert).not.toHaveBeenCalled();
  expect(table.update).not.toHaveBeenCalled();
});

it('지난 도전 기록이 정정되면 진행 중인 자유판은 유지하고 도전판은 빈 준비판으로 돌린다', async () => {
  const won = syncCompletions(startMission(draft, [], 'me'), books, 'me');
  const free = startMission({ ...won, mode: 'free' }, books, 'me');
  const reset = verifyMarks(free, [], 'me');
  expect(reset.mode).toBe('free');
  expect(reset.auto?.queues).toEqual({ 3: [] });
  expect(reset.challenge).toEqual(Array(9).fill(null));
  table.maybeSingle
    .mockResolvedValueOnce({ data: { revision: 1, game: free } })
    .mockResolvedValueOnce({ data: { revision: 2 } });
  expect((await PUT(req({ revision: 1, game: reset }))).status).toBe(200);
  expect(
    (await putFrom(free, { ...reset, challenge: draft.challenge })).status
  ).toBe(409);
});

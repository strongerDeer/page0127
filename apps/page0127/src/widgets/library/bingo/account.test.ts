import { afterEach, expect, it, vi } from 'vitest';

import { createTestBook } from '@/entities/book/model/createTestBook';

import { accountSession, type AccountState } from './account';
import { startMission } from './autoFill';
import { manualTile, restore, storageKey } from './board';

afterEach(() => vi.unstubAllGlobals());
// 2026-12-24 HJ: 판 단위. 서버는 늘 같은 칸(2027)과 완료 기록을 준다.
const season = { edition: 2027, history: [] };
const empty = () => restore(null, []);
function setup() {
  const request = vi.fn();
  vi.stubGlobal('fetch', request);
  const getItem = vi.fn();
  vi.stubGlobal('localStorage', { getItem });
  const updates: AccountState[] = [];
  const session = accountSession('reader', (state) => updates.push(state));
  return { request, getItem, session, last: () => updates.at(-1) };
}
it('첫 접속만 기존 판을 가져오고 다음부터는 계정 판을 쓴다', async () => {
  const { request, getItem, session, last } = setup();
  const old = empty();
  old.boards[3][2] = manualTile('기존 책');
  getItem.mockReturnValue(JSON.stringify(old));
  request
    .mockResolvedValueOnce(
      Response.json({ ...season, revision: 0, game: null })
    )
    .mockResolvedValueOnce(Response.json({ ...season, revision: 1 }))
    .mockResolvedValueOnce(
      Response.json({ ...season, revision: 2, game: empty() })
    );
  await session.open([], []);
  await vi.waitFor(() => expect(last()?.status).toBe('saved'));
  expect(getItem).toHaveBeenCalledWith(storageKey('reader'));
  expect(JSON.parse(request.mock.calls[1][1].body)).toEqual({
    edition: 2027,
    revision: 0,
    game: old,
  });
  await session.open([], []);
  expect(last()?.game).toEqual(empty());
  expect(getItem).toHaveBeenCalledTimes(1);
  expect(request).toHaveBeenCalledTimes(3);
});
it('빠르게 연속 입력하면 저장 응답 후 마지막 판을 다음 버전으로 보낸다', async () => {
  const { request, session, last } = setup();
  request
    .mockResolvedValueOnce(
      Response.json({ ...season, revision: 7, game: empty() })
    )
    .mockResolvedValueOnce(Response.json({ ...season, revision: 8 }))
    .mockResolvedValueOnce(Response.json({ ...season, revision: 9 }));
  await session.open([], []);
  const latest = empty();
  latest.boards[3][0] = manualTile('마지막');
  session.save(empty());
  session.save(empty());
  session.save(latest);
  await vi.waitFor(() => expect(last()?.status).toBe('saved'));
  expect(request).toHaveBeenCalledTimes(3);
  expect(JSON.parse(request.mock.calls[2][1].body)).toEqual({
    edition: 2027,
    revision: 8,
    game: latest,
  });
});
it('조회 실패로 새 판을 만들지 않고 저장 실패 시 재시도하며 충돌 시 전송을 멈춘다', async () => {
  const { request, session, last } = setup();
  request
    .mockRejectedValueOnce(Error())
    .mockResolvedValueOnce(
      Response.json({ ...season, revision: 1, game: empty() })
    )
    .mockRejectedValueOnce(Error())
    .mockResolvedValueOnce(new Response(null, { status: 409 }));
  await session.open([], []);
  expect(last()).toMatchObject({ game: null, status: 'failed' });
  await session.open([], []);
  const game = empty();
  session.save(game);
  await vi.waitFor(() => expect(last()?.status).toBe('failed'));
  await session.retry();
  expect(last()).toMatchObject({ game, status: 'conflict' });
  session.save(empty());
  expect(request).toHaveBeenCalledTimes(4);
});
it('예전 탭의 연도 응답이나 깨진 기록은 판으로 쓰지 않는다', async () => {
  const { request, session, last } = setup();
  request
    .mockResolvedValueOnce(
      Response.json({ edition: 2028, history: [], revision: 1, game: empty() })
    )
    .mockResolvedValueOnce(
      Response.json({ edition: 2027, revision: 1, game: empty() })
    );
  await session.open([], []);
  expect(last()).toMatchObject({ status: 'failed', game: null });
  await session.open([], []);
  expect(last()).toMatchObject({ status: 'failed', game: null });
});

it('완료한 빙고 기록을 함께 받고 모양이 틀린 줄은 버린다', async () => {
  const { request, session, last } = setup();
  const board = Array.from({ length: 9 }, (_, i) => ({
    ...manualTile('책 ' + i),
    read: true,
  }));
  const row = {
    id: 3,
    board_key: '3',
    size: 3,
    started_on: '2026-12-24',
    finished_on: '2027-01-05',
    board,
  };
  request.mockResolvedValueOnce(
    Response.json({
      ...season,
      revision: 2,
      game: empty(),
      history: [row, { ...row, id: 4, board: board.slice(1) }, { id: 5 }],
    })
  );
  await session.open([], []);
  expect(last()).toMatchObject({ status: 'saved' });
  expect(last()?.history).toEqual([
    {
      id: 3,
      boardKey: '3',
      size: 3,
      startedOn: '2026-12-24',
      finishedOn: '2027-01-05',
      board,
    },
  ]);
});

it('해가 바뀌어도 같은 판을 이어 쓰고 시작일 이후 완독만 채운다', async () => {
  const { request, session, last } = setup();
  const game = startMission(empty(), [], 'reader', new Date('2027-12-05'));
  game.boards[3][0] = manualTile('계속 읽을 책');
  const books = ['2027-11-30', '2027-12-20', '2028-01-02'].map((day) =>
    createTestBook({ user_id: 'reader', completed_date: day, title: day })
  );
  request
    .mockResolvedValueOnce(Response.json({ ...season, revision: 4, game }))
    .mockRejectedValueOnce(Error('offline'))
    .mockResolvedValueOnce(Response.json({ revision: 5 }));
  await session.open([], books);
  await vi.waitFor(() => expect(last()?.status).toBe('failed'));
  const filled = last()?.game;
  expect(filled?.boards[3].filter((t) => t?.read).map((t) => t?.title)).toEqual(
    ['2027-12-20', '2028-01-02']
  );
  await session.retry();
  expect(last()?.status).toBe('saved');
  expect(request.mock.calls[2][1].body).toBe(request.mock.calls[1][1].body);
  expect(JSON.parse(request.mock.calls[2][1].body)).toEqual({
    edition: 2027,
    revision: 4,
    game: filled,
  });
});

it('새 자유판은 시작 전까지 완독을 가져오지 않는다', async () => {
  const { request, session, last } = setup();
  const book = createTestBook({ user_id: 'reader', completed_year: 2027 });
  request
    .mockResolvedValueOnce(
      Response.json({ ...season, revision: 0, game: null })
    )
    .mockResolvedValueOnce(Response.json({ revision: 1 }));
  await session.open([], [book]);
  await vi.waitFor(() => expect(last()?.status).toBe('saved'));
  expect(last()?.game).toEqual(empty());
});

it('옛 자유판 미리보기의 자동 시작은 해제하고 저장한 책과 핀은 유지한다', async () => {
  const { request, session, last } = setup();
  const old = empty();
  old.boards[3][2] = manualTile('고정');
  request
    .mockResolvedValueOnce(
      Response.json({
        ...season,
        revision: 3,
        game: { ...old, auto: { seen: [], queues: { 3: [] } } },
      })
    )
    .mockResolvedValueOnce(Response.json({ revision: 4 }));
  await session.open([], []);
  await vi.waitFor(() => expect(last()?.status).toBe('saved'));
  expect(last()?.game).toEqual(old);
});

it('시작일 없이 예전에 자동 등록된 도전판은 시작 전 상태로 되돌린다', async () => {
  const { request, session, last } = setup();
  const legacy = {
    ...empty(),
    mode: 'challenge',
    challenge: Array.from({ length: 9 }, (_, i) => manualTile('책 ' + i)),
    auto: { seen: [], queues: { challenge: [] } },
  };
  request
    .mockResolvedValueOnce(
      Response.json({ ...season, revision: 8, game: legacy })
    )
    .mockResolvedValueOnce(Response.json({ revision: 9 }));
  await session.open(
    [],
    [
      createTestBook({
        user_id: 'reader',
        title: '책 0',
        completed_date: '2025-01-01',
      }),
    ]
  );
  await vi.waitFor(() => expect(last()?.status).toBe('saved'));
  const game = last()?.game;
  expect(game?.challenge).toEqual(legacy.challenge);
  expect(game?.auto).toBeUndefined();
  expect(game?.missions).toBeUndefined();
});

it('목표 옆 빙고 요약은 비어 있는 계정에 판을 생성하지 않는다', async () => {
  const { request, session, last } = setup();
  request.mockResolvedValueOnce(
    Response.json({ ...season, revision: 0, game: null })
  );
  await session.open([], [], false, true);
  expect(last()?.game).toBeNull();
  expect(request).toHaveBeenCalledTimes(1);
});

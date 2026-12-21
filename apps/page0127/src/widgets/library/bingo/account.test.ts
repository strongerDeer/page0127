import { afterEach, expect, it, vi } from 'vitest';

import { createTestBook } from '@/entities/book/model/createTestBook';

import { accountSession, type AccountState } from './account';
import { completionLabel, startMission, syncCompletions } from './autoFill';
import { manualTile, restore, storageKey } from './board';
import { bingoCalendar } from './edition';

afterEach(() => vi.unstubAllGlobals());
const season = { edition: 2027, currentYear: 2027, years: [] };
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
it('새해에 기존 브라우저 판은 다시 가져오지 않고 지난 판의 보기 전환도 저장하지 않는다', async () => {
  const { request, getItem, session, last } = setup();
  const current = { edition: 2028, currentYear: 2028, years: [2027] };
  const old = empty();
  old.boards[3][4] = manualTile('작년 책');
  getItem.mockReturnValue(JSON.stringify(old));
  request
    .mockResolvedValueOnce(
      Response.json({ ...current, revision: 0, game: null })
    )
    .mockResolvedValueOnce(Response.json({ revision: 1 }))
    .mockResolvedValueOnce(
      Response.json({ ...current, edition: 2027, revision: 3, game: old })
    );
  await session.open([], []);
  await vi.waitFor(() => expect(last()?.status).toBe('saved'));
  expect(getItem).not.toHaveBeenCalled();
  expect(JSON.parse(request.mock.calls[1][1].body)).toEqual({
    edition: 2028,
    revision: 0,
    game: empty(),
  });
  await session.open([], [], false, 2027);
  expect(last()).toMatchObject({ edition: 2027, status: 'archive', game: old });
  expect(request.mock.calls[2][0]).toContain('year=2027');
  session.save({ ...old, mode: 'free' });
  expect(request).toHaveBeenCalledTimes(3);
});
it('미리 만든 판은 그 연도에 저장하고 올해 판과 섞지 않는다', async () => {
  const { request, session, last } = setup();
  const current = { ...season, nextYear: 2028 };
  const preview = empty();
  preview.boards[3][0] = manualTile('내년 첫 책');
  request
    .mockResolvedValueOnce(
      Response.json({ ...current, edition: 2028, revision: 0, game: null })
    )
    .mockResolvedValueOnce(Response.json({ revision: 1 }))
    .mockResolvedValueOnce(Response.json({ revision: 2 }))
    .mockResolvedValueOnce(
      Response.json({ ...current, revision: 6, game: empty() })
    )
    .mockResolvedValueOnce(
      Response.json({
        edition: 2028,
        currentYear: 2028,
        years: [2027],
        revision: 2,
        game: preview,
      })
    );
  await session.open([], [], false, 2028);
  await vi.waitFor(() => expect(last()?.status).toBe('saved'));
  session.save(preview);
  await vi.waitFor(() => expect(last()?.status).toBe('saved'));
  expect(JSON.parse(request.mock.calls[2][1].body)).toMatchObject({
    edition: 2028,
    revision: 1,
    game: preview,
  });
  await session.open([], [], false, 2027);
  expect(last()).toMatchObject({ edition: 2027, game: empty() });
  await session.open([], []);
  expect(last()).toMatchObject({
    edition: 2028,
    game: preview,
    status: 'saved',
  });
  expect(last()?.nextYear).toBeUndefined();
});
it('연말에 열어 둔 판의 저장은 새해 판으로 재시도하지 않는다', async () => {
  const { request, session, last } = setup();
  request
    .mockResolvedValueOnce(
      Response.json({ ...season, revision: 2, game: empty() })
    )
    .mockResolvedValueOnce(
      Response.json({ currentYear: 2028 }, { status: 409 })
    );
  await session.open([], []);
  session.save(empty());
  await vi.waitFor(() =>
    expect(last()).toMatchObject({
      status: 'conflict',
      edition: 2027,
      currentYear: 2028,
    })
  );
  session.save(empty());
  expect(request).toHaveBeenCalledTimes(2);
});

it('12월 미리 만든 판은 새해 재접속 때 그해 완독만 한 번 채우고 저장 실패 후에도 보존한다', async () => {
  const { request, session, last } = setup();
  const game = startMission(
    empty(),
    [],
    'reader',
    2028,
    new Date('2027-12-05')
  );
  game.boards[3][0] = manualTile('계속 읽을 책');
  const books = [2027, 2028].map((year) =>
    createTestBook({
      user_id: 'reader',
      completed_year: year,
      title: String(year),
    })
  );
  const saved = { edition: 2028, revision: 4, game };
  const january = { ...saved, currentYear: 2028, years: [2027] };
  request
    .mockResolvedValueOnce(
      Response.json({ ...season, ...saved, nextYear: 2028 })
    )
    .mockResolvedValueOnce(Response.json(january))
    .mockRejectedValueOnce(Error('offline'))
    .mockResolvedValueOnce(Response.json({ revision: 5 }));
  await session.open([], books, false, 2028);
  expect(last()).toMatchObject({ status: 'saved', game });
  expect(request).toHaveBeenCalledTimes(1);
  await session.open([], books);
  await vi.waitFor(() => expect(last()?.status).toBe('failed'));
  const filled = last()?.game;
  expect(filled?.boards[3].filter(Boolean)).toMatchObject([
    { title: '계속 읽을 책' },
    { title: '2028', read: true },
  ]);
  await session.retry();
  expect(last()?.status).toBe('saved');
  expect(request.mock.calls[3][1].body).toBe(request.mock.calls[2][1].body);
  expect(JSON.parse(request.mock.calls[3][1].body)).toEqual({
    edition: 2028,
    revision: 4,
    game: filled,
  });
  request.mockResolvedValueOnce(
    Response.json({ ...january, revision: 5, game: filled })
  );
  await session.open([], books);
  expect(last()).toMatchObject({ status: 'saved', game: filled });
  expect(request).toHaveBeenCalledTimes(5);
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
        edition: 2028,
        currentYear: 2027,
        nextYear: 2028,
        years: [],
        revision: 3,
        game: { ...old, auto: { seen: [], queues: { 3: [] } } },
      })
    )
    .mockResolvedValueOnce(Response.json({ revision: 4 }));
  await session.open([], [], false, 2028);
  await vi.waitFor(() => expect(last()?.status).toBe('saved'));
  expect(last()?.game).toEqual(old);
});

it('이전 버전에서 시작한 내년 도전판도 1월부터 소요일을 계산한다', async () => {
  const { request, session, last } = setup();
  const calendar = bingoCalendar(new Date('2026-12-21T15:00:00Z'));
  const legacy = {
    ...empty(),
    mode: 'challenge',
    challenge: Array.from({ length: 9 }, (_, i) => manualTile('책 ' + i)),
    auto: { seen: [], queues: { challenge: [] } },
  };
  request
    .mockResolvedValueOnce(
      Response.json({
        ...calendar,
        edition: 2027,
        years: [],
        revision: 8,
        game: legacy,
      })
    )
    .mockResolvedValueOnce(Response.json({ revision: 9 }));
  await session.open([], [], false, 2027);
  await vi.waitFor(() => expect(last()?.status).toBe('saved'));

  const started = last()?.game;
  expect(started?.challenge).toEqual(legacy.challenge);
  expect(started?.auto).toEqual(legacy.auto);
  expect(started?.missions?.challenge).toEqual({ startedOn: '2027-01-01' });
  expect(request).toHaveBeenCalledTimes(2);
  const completed = [0, 1, 2, 4, 5, 8].map((i) =>
    createTestBook({ user_id: 'reader', title: '책 ' + i, completed_year: 2027 })
  );
  const finished = syncCompletions(
    started!,
    completed,
    'reader',
    2027,
    'registration',
    new Date('2027-01-03T05:00:00Z')
  );
  expect(completionLabel(finished.missions?.challenge)).toBe(
    '3일 만에 빙고 완료!'
  );
});

it('이미 해당 연도가 시작됐다면 시작일 없는 옛 도전판의 날짜를 추정하지 않는다', async () => {
  const { request, session, last } = setup();
  const legacy = {
    ...empty(),
    mode: 'challenge',
    challenge: Array(9).fill(null),
    auto: { seen: [], queues: { challenge: [] } },
  };
  request.mockResolvedValueOnce(
    Response.json({ ...season, revision: 8, game: legacy })
  );
  await session.open([], []);
  expect(last()).toMatchObject({ status: 'saved', game: legacy });
  expect(last()?.game?.missions).toBeUndefined();
  expect(request).toHaveBeenCalledTimes(1);
});

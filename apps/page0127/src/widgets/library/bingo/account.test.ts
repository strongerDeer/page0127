import { afterEach, expect, it, vi } from 'vitest';

import { accountSession, type AccountState } from './account';
import { manualTile, restore, storageKey } from './board';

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

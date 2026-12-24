import { expect, it } from 'vitest';

import { createTestBook } from '@/entities/book/model/createTestBook';

import {
  completionDay,
  nextMission,
  restartBoard,
  startMission,
  syncCompletions,
  verifyMarks,
} from './autoFill';
import { draw, type Game, score, tilesFor } from './board';

// 2026-12-24 HJ: 빙고는 연도 단위가 아니라 판 단위. 판을 시작한 날부터 완독이 반영되고,
// 끝내거나 새로 시작할 수 있다. 연도 경계(12/31 → 1/1)는 더 이상 의미가 없다.
const owner = 'reader';
const book = (i: number, completed_date: string | null, extra = {}) =>
  createTestBook({
    user_id: owner,
    id: String(i),
    title: '책 ' + i,
    isbn: 'isbn' + i,
    status: 'completed',
    completed_date,
    ...extra,
  });
const wishes = Array.from({ length: 9 }, (_, i) =>
  createTestBook({
    user_id: owner,
    id: String(i),
    title: '책 ' + i,
    isbn: 'isbn' + i,
    status: 'want_to_read',
  })
);
const pool = tilesFor(wishes, owner);
const fresh = (): Game => ({ size: 3, boards: { 3: draw(3, pool) } });

it('완독일을 알면 그 날, 연도만 알면 그 해에 등록한 날을 완독일로 본다', () => {
  expect(completionDay(book(0, '2026-12-20'))).toBe('2026-12-20');
  expect(
    completionDay(
      book(1, null, {
        completed_year: 2026,
        created_at: '2026-12-24T16:00:00Z',
      })
    )
  ).toBe('2026-12-25');
  // 오래전 읽은 책(연도만, 등록은 나중)은 판 기간을 알 수 없어 반영하지 않는다.
  expect(
    completionDay(
      book(2, null, {
        completed_year: 2019,
        created_at: '2026-12-24T00:00:00Z',
      })
    )
  ).toBeNull();
});

it('12월에 시작해도 시작한 날부터의 완독이 바로 반영되고, 그 전 완독은 빠진다', () => {
  const now = new Date('2026-12-24T03:00:00Z');
  const started = startMission(fresh(), [], owner, now);
  expect(started.missions?.['3']?.startedOn).toBe('2026-12-24');
  const board = started.boards[3];
  const ids = board.map((t) => Number(t!.id));
  const library = [
    book(ids[0], '2026-12-23'), // 시작 전날 → 빠짐
    book(ids[1], '2026-12-24'),
    book(ids[2], '2026-12-25'),
  ];
  const next = syncCompletions(started, library, owner, 'library', now);
  const read = next.boards[3].filter((t) => t?.read).map((t) => t!.id);
  expect(read).toEqual(expect.arrayContaining([String(ids[1]), String(ids[2])]));
  expect(read).not.toContain(String(ids[0]));
});

it('해가 바뀌어도 같은 판이 계속 이어진다', () => {
  const started = startMission(
    fresh(),
    [],
    owner,
    new Date('2026-12-24T03:00:00Z')
  );
  const board = started.boards[3];
  const row = board.slice(0, 3).map((t, i) =>
    book(Number(t!.id), ['2026-12-31', '2027-01-01', '2027-03-02'][i])
  );
  const next = syncCompletions(
    started,
    row,
    owner,
    'library',
    new Date('2027-03-02T03:00:00Z')
  );
  expect(score(next.boards[3]).wins).toHaveLength(1);
  // 재접속 검증에서도 시작일 이후 완독이면 지우지 않는다.
  expect(verifyMarks(next, row, owner)).toBe(next);
  // 시작일 전 기록으로 바뀌면 그 칸만 풀린다.
  const moved = [{ ...row[0], completed_date: '2026-12-01' }, ...row.slice(1)];
  expect(score(verifyMarks(next, moved, owner).boards[3]).read).toBe(2);
});

it('새로 시작하기는 지금 모드의 판만 비우고 미션·대기열을 지운다', () => {
  const started = startMission(
    { ...fresh(), mode: 'challenge', challenge: draw(3, pool) },
    [],
    owner,
    new Date('2026-12-24T03:00:00Z')
  );
  const free = startMission(
    { ...started, mode: 'free' },
    [],
    owner,
    new Date('2026-12-24T03:00:00Z')
  );
  free.boards[3][0] = { ...free.boards[3][0]!, read: true, pinned: true };
  const restarted = restartBoard(free, pool);
  expect(restarted.boards[3].some((t) => t?.read || t?.pinned)).toBe(false);
  expect(restarted.missions?.['3']).toBeUndefined();
  expect(restarted.auto?.queues['3']).toBeUndefined();
  // 다른 모드(도전)의 진행은 그대로 둔다.
  expect(restarted.missions?.challenge).toEqual(free.missions?.challenge);
  expect(restarted.auto?.queues.challenge).toEqual(
    free.auto?.queues.challenge
  );
  const challenge = restartBoard({ ...restarted, mode: 'challenge' }, pool);
  expect(challenge.challenge).toHaveLength(9);
  expect(challenge.missions?.challenge).toBeUndefined();
  expect(challenge.auto).toBeUndefined();
});

it('다시 섞기는 핀과 읽은 칸을 그 자리에 두고 나머지만 바꾼다', () => {
  const board = draw(3, pool);
  board[0] = { ...board[0]!, pinned: true };
  board[8] = { ...board[8]!, read: true };
  for (let attempt = 0; attempt < 5; attempt++) {
    const next = draw(3, pool, board);
    expect(next[0]).toEqual(board[0]);
    expect(next[8]).toEqual(board[8]);
    expect(new Set(next.map((t) => t?.id)).size).toBe(9);
  }
});

it('다음 단계로 넘어가도 앞 판에서 읽은 칸은 그대로 인정된다', () => {
  // 도전 3×3을 12/24에 시작해 1/5에 끝내고, 1/10에 4×4를 시작한다.
  const challenge = Array.from({ length: 9 }, (_, i) => ({
    ...tilesFor([book(i, null)], owner)[0],
    read: false,
  }));
  const library = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) =>
    book(i, i < 7 ? '2027-01-0' + (i + 1) : '2027-01-12')
  );
  let game = startMission(
    { size: 3, boards: { 3: draw(3, []) }, mode: 'challenge', challenge },
    [],
    owner,
    new Date('2026-12-24T03:00:00Z')
  );
  game = syncCompletions(
    game,
    library.slice(0, 7),
    owner,
    'library',
    new Date('2027-01-07T03:00:00Z')
  );
  expect(score(game.challenge!).wins.length).toBeGreaterThanOrEqual(3);
  game = nextMission(game, []);
  expect(game.missions?.challenge?.countsFrom).toBe('2026-12-24');
  game = startMission(game, library, owner, new Date('2027-01-10T03:00:00Z'));
  expect(game.missions?.challenge).toMatchObject({
    startedOn: '2027-01-10',
    countsFrom: '2026-12-24',
  });
  const before = score(game.challenge!).read;
  expect(before).toBeGreaterThanOrEqual(7);
  // 다시 열어도(검사) 앞 판의 읽음 표시가 지워지지 않는다.
  expect(score(verifyMarks(game, library, owner).challenge!).read).toBe(before);
  // 새로 시작하면 기준일도 새 판 시작일로 돌아간다.
  const again = startMission(
    restartBoard(game, pool),
    library,
    owner,
    new Date('2027-02-01T03:00:00Z')
  );
  expect(again.missions?.challenge).toEqual({ startedOn: '2027-02-01' });
});

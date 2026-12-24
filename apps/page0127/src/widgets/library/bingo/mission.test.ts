import { expect, it } from 'vitest';

import { createTestBook } from '@/entities/book/model/createTestBook';

import {
  boardKey,
  completionLabel,
  nextMission,
  startMission,
  syncCompletions,
  verifyMarks,
} from './autoFill';
import {
  draw,
  type Game,
  manualTile,
  parseGame,
  restore,
  score,
  tilesFor,
} from './board';

const owner = 'reader';
const books = Array.from({ length: 12 }, (_, i) =>
  createTestBook({
    user_id: owner,
    id: String(i),
    title: '책 ' + i,
    isbn: 'isbn' + i,
    status: 'completed',
    // 2026-12-24 HJ: 판 단위. 완독일이 판 시작일 이후여야 칸에 들어간다.
    completed_date: '2027-05-04',
    completed_year: null,
  })
);
const draft = () => restore(null, tilesFor(books.slice(0, 9), owner));
it.each(['free', 'challenge'] as const)(
  '%s 시작·소요일 고정·다음 단계·무작위 배치·핀·재접속',
  (mode) => {
    const initial: Game = {
      ...draft(),
      mode,
      challenge: draw(3, tilesFor(books.slice(0, 9), owner)),
    };
    const active = (g: Game) =>
      mode === 'free' ? g.boards[g.size] : g.challenge!;
    const key = boardKey(initial);
    const get = (g: Game) => g.missions?.[key];
    const board = active(initial);
    board[4]!.pinned = true;
    const rows = [0, 1, 2, 4, 5, 8].map((i) => books[Number(board[i]!.id)]);
    expect(syncCompletions(initial, rows, owner)).toBe(initial);
    const start = startMission(
      initial,
      [],
      owner,
      new Date('2027-01-01T00:00:00Z')
    );
    expect(get(start)?.startedOn).toBe('2027-01-01');
    const loaded = parseGame(JSON.parse(JSON.stringify(start)))!;
    const almost = syncCompletions(
      loaded,
      rows.slice(0, 5),
      owner,
      'registration',
      new Date('2027-01-01T14:59:59Z')
    );
    expect(get(almost)?.finishedOn).toBeUndefined();
    const achieved = syncCompletions(
      almost,
      rows.slice(5),
      owner,
      'registration',
      new Date('2027-01-01T15:00:00Z')
    );
    expect(score(active(achieved)).wins).toHaveLength(3);
    expect(completionLabel(get(achieved))).toBe('2일 만에 빙고 완료!');
    const later = syncCompletions(
      achieved,
      [books[10]],
      owner,
      'registration',
      new Date('2027-02-10T00:00:00Z')
    );
    expect(completionLabel(get(parseGame(later)!))).toBe('2일 만에 빙고 완료!');
    const next = parseGame(nextMission(achieved, []))!;
    expect(active(next)[5]).toEqual(active(achieved)[4]);
    expect(score(active(next)).read).toBe(6);
    expect(score(active(next)).wins.length).toBeLessThan(4);
    expect(next.auto?.queues[boardKey(next)]).toBeUndefined();
    const restarted = startMission(
      next,
      rows,
      owner,
      new Date('2027-01-04T15:00:00Z')
    );
    // 다음 단계는 앞 판 시작일부터 센다(가져온 읽음 칸 유지).
    expect(restarted.missions?.[boardKey(next)]).toEqual({
      startedOn: '2027-01-05',
      countsFrom: '2027-01-01',
    });
    expect(score(active(restarted)).read).toBe(6);
  }
);
it('수동 표시·다른 사람·판 시작 전·읽고 싶어요는 완독으로 인정하지 않고 직접 입력한 제목은 연결한다', () => {
  const game = {
    ...restore(null, []),
    missions: { 3: { startedOn: '2027-05-01' } },
  };
  for (let i = 0; i < 4; i++)
    game.boards[3][i] = { ...manualTile('책' + i), read: true };
  const checked = verifyMarks(
    game,
    [
      books[0],
      { ...books[1], status: 'want_to_read' },
      { ...books[2], user_id: 'other' },
      { ...books[3], completed_date: '2027-04-30' },
    ],
    owner
  );
  expect(score(checked.boards[3]).read).toBe(1);
  expect(checked.boards[3][0]?.read).toBe(true);
  expect(checked.boards[3][2]?.pinned).toBe(true);
});
it('당일 달성, 시작 전 기록 제외, 완독 대기열을 다음 판에 반영', () => {
  const time = new Date('2027-05-04T11:00:00Z');
  const g = startMission(
    { ...restore(null, []), mode: 'challenge', challenge: draw(3, []) },
    [books[0]],
    owner,
    time
  );
  const completed = syncCompletions(g, books, owner, 'library', time);
  expect(completionLabel(completed.missions?.challenge)).toBe(
    '하루 만에 빙고 완료!'
  );
  expect(completed.challenge!.some((t) => t?.id === '0')).toBe(false);
  const next = parseGame(nextMission(completed, []))!;
  const active = startMission(next, books, owner, time);
  expect(score(active.challenge!).read).toBe(11);
});

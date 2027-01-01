import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

import { createTestBook } from '@/entities/book/model/createTestBook';

import {
  playingKeys,
  restartBoard,
  showBoard,
  startMission,
  syncCompletions,
  verifyMarks,
} from './autoFill';
import {
  draw,
  expandStage,
  type Game,
  manualTile,
  restore,
  score,
  shareTiles,
  tilesFor,
} from './board';

const owner = 'reader';
const books = Array.from({ length: 12 }, (_, i) =>
  createTestBook({
    user_id: owner,
    title: '책 ' + i,
    completed_date: '2027-01-01',
    completed_year: null,
    id: String(i),
    isbn: 'isbn' + i,
  })
);
// 2026-12-24 HJ: 판 단위. 판은 오늘(2027-01-01) 시작하고 그날부터의 완독만 센다.
beforeAll(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2027-01-01T00:00:00Z'));
});
afterAll(() => vi.useRealTimers());
const empty = () => restore(null, []);
const active = () => startMission(empty(), [], owner);
const reload = (game: Game) => restore(JSON.stringify(game), []);

describe('서재 완독 자동 채우기', () => {
  it('설정 전에 등록한 완독은 제외하고, 읽고 싶어요에서 완독한 책은 같은 칸에서 표시한다', () => {
    const [old, book] = books;
    const game = empty();
    game.boards[3][7] = { ...tilesFor([book], owner)[0], pinned: true };
    const started = startMission(
      game,
      [old, { ...book, status: 'want_to_read' }],
      owner
    );
    const next = syncCompletions(reload(started), [old, book], owner);
    expect(next.boards[3][7]).toMatchObject({
      id: book.id,
      read: true,
      pinned: true,
    });
    expect(next.boards[3].filter(Boolean)).toHaveLength(1);
    expect(game.boards[3][7]?.read).toBe(false);
  });
  it('재독을 중복 배치하지 않고 수동으로 지운 읽음 표시는 다시 켜지 않는다', () => {
    const library = [books[0], { ...books[0], id: 'reread' }];
    const game = syncCompletions(active(), library, owner);
    expect(score(game.boards[3]).read).toBe(1);
    game.boards[3][4]!.read = false;
    const saved = reload(game);
    expect(syncCompletions(saved, library, owner)).toBe(saved);
    expect(
      syncCompletions(saved, [...library, books[1]], owner).boards[3][4]?.read
    ).toBe(false);
  });
  it('기존 칸을 먼저 맞추고 빈칸과 고정하지 않은 미완독 칸만 교체한다', () => {
    const game = active();
    const board = game.boards[3];
    board.fill(manualTile('고정'));
    board[0] = tilesFor([books[8]], owner)[0];
    board[3] = tilesFor([books[9]], owner)[0];
    board[6] = null;
    const next = syncCompletions(game, [books[0], books[1], books[8]], owner);
    expect(next.boards[3][0]).toMatchObject({ id: '8', read: true });
    expect(next.boards[3][6]?.id).toBe('0');
    expect(next.boards[3][3]?.id).toBe('1');
    expect(next.boards[3][2]).toEqual(manualTile('고정'));
  });
  it('도전 단계를 확장하면 대기 중이던 완독까지 반영한다', () => {
    const start = startMission(
      { ...empty(), mode: 'challenge', challenge: draw(3, []) },
      [],
      owner
    );
    const saved = reload(syncCompletions(start, books, owner));
    expect(score(saved.challenge!).read).toBe(9);
    expect(saved.auto?.queues.challenge).toHaveLength(3);
    expect(syncCompletions(saved, books, owner)).toBe(saved);
    const next = syncCompletions(
      { ...saved, challenge: expandStage(saved.challenge!, []) },
      books,
      owner
    );
    expect(score(next.challenge!).read).toBe(12);
    expect(next.auto?.queues.challenge).toEqual([]);
    expect(score(next.boards[3]).read).toBe(0);
  });
  it('다른 크기의 자유판을 준비해도 기존 판에만 완독이 쌓인다', () => {
    const game = active();
    game.boards[4] = draw(4, []);
    game.size = 4;
    const both = startMission(game, books.slice(0, 1), owner);
    expect(both).toBe(game);
    const updated = syncCompletions(reload(both), books.slice(0, 3), owner);
    expect(score(updated.boards[3]).read).toBe(3);
    expect(score(updated.boards[4]).read).toBe(0);
    expect(showBoard(updated, playingKeys(updated)[0]).size).toBe(3);
  });
  it('가려진 책과 다른 회원의 책을 제외하고 비공개 책은 이미지에서 숨긴다', () => {
    const library = [
      { ...books[0], user_id: 'someone' },
      { ...books[1], is_masked: true },
      { ...books[2], is_public: false, personal_memo: 'secret' },
    ];
    const next = syncCompletions(active(), library, owner);
    expect(next.auto?.seen).toEqual(['2']);
    expect(next.boards[3][4]?.id).toBe('2');
    expect(shareTiles(next.boards[3], library, owner)[4]).toEqual({
      book: null,
      read: true,
    });
    expect(JSON.stringify(next)).not.toContain('secret');
  });
  it('잘못된 자동 채우기 설정을 버려도 저장한 기존 판을 유지한다', () => {
    const game = empty();
    game.boards[3][2] = manualTile('직접 추가');
    expect(
      restore(
        JSON.stringify({
          ...game,
          auto: { seen: [], queues: { 3: [false], 4: [] } },
        }),
        []
      )
    ).toEqual(game);
  });
});
it('판 시작일 이후 완독일과 그 해 등록한 연도만 기록을 반영하고 나머지는 제외한다', () => {
  const library = [
    { ...books[0], completed_date: '2026-12-31' },
    { ...books[1], completed_date: '2028-01-01' },
    {
      ...books[2],
      completed_date: null,
      completed_year: 2027,
      created_at: '2027-03-01T00:00:00Z',
    },
    {
      ...books[3],
      completed_date: null,
      completed_year: 2027,
      created_at: '2028-01-05T00:00:00Z',
    },
    { ...books[4], completed_date: null },
  ];
  const game = syncCompletions(active(), library, owner);
  expect(score(game.boards[3]).read).toBe(2);
  // 시작 전 완독(0)도 '본 책'으로만 남겨 나중에 다시 세지 않는다.
  expect(new Set(game.auto?.seen)).toEqual(new Set(['0', '1', '2']));
  expect(game.boards[3].filter((t) => t?.read).map((t) => t?.id)).toEqual(
    expect.arrayContaining(['1', '2'])
  );
});

describe('도전 준비와 시작', () => {
  const draft = (): Game => ({
    ...active(),
    mode: 'challenge',
    challenge: draw(3, []),
    challengeDraft: 'auto',
  });
  it('준비 중에는 자유판만 채우고 시작 이후의 새 완독만 도전판에 반영한다', () => {
    const prepared = draft();
    prepared.challenge![0] = manualTile('고정할 책');
    const pending = reload(syncCompletions(prepared, [books[0]], owner));
    expect(score(pending.boards[3]).read).toBe(1);
    expect(pending.challenge).toEqual(prepared.challenge);
    expect(startMission(pending, books.slice(0, 2), owner)).toBe(pending);
    const reset = restartBoard(showBoard(pending, '3'), []);
    const started = reload(
      startMission(showBoard(reset, 'challenge'), books.slice(0, 2), owner)
    );
    expect(started.challengeDraft).toBeUndefined();
    expect(started.challenge).toEqual(prepared.challenge);
    expect(score(started.boards[3]).read).toBe(0);
    expect(startMission(started, [], owner)).toBe(started);
    const next = syncCompletions(started, books.slice(0, 3), owner);
    expect(score(next.challenge!).read).toBe(1);
    expect(next.challenge!.find((t) => t?.read)?.id).toBe(books[2].id);
    expect(next.challenge![0]).toEqual(prepared.challenge![0]);
  });
  it('기존 수동 준비판도 시작하면 완독 기록을 사용한다', () => {
    const manual = reload({
      ...draft(),
      auto: undefined,
      missions: undefined,
      challengeDraft: 'manual',
    });
    const started = reload(startMission(manual, [], owner));
    expect(started.auto?.queues).toEqual({ challenge: [] });
    expect(score(syncCompletions(started, books, owner).challenge!).read).toBe(
      9
    );
  });
  it('기존 도전판과 확장한 판은 준비 단계로 돌아가지 않는다', () => {
    const game = draft();
    delete game.challengeDraft;
    expect(reload(game)).toEqual(game);
    expect(
      reload({ ...draft(), challenge: draw(4, []) }).challengeDraft
    ).toBeUndefined();
  });
});

it('목표를 달성하면 다른 모드를 시작할 수 있고 새 완독은 새 판에만 들어간다', () => {
  const initial = startMission(
    { ...empty(), mode: 'challenge', challenge: draw(3, []) },
    [],
    owner
  );
  const won = syncCompletions(initial, books.slice(0, 9), owner);
  expect(playingKeys(won)).toEqual([]);
  const next = startMission(showBoard(won, '3'), books.slice(0, 9), owner);
  expect(playingKeys(next)).toEqual(['3']);
  const updated = syncCompletions(
    reload(next),
    [books[9]],
    owner,
    'registration'
  );
  expect(score(updated.boards[3]).read).toBe(1);
  expect(updated.auto?.queues.challenge).toEqual([]);
  expect(updated.challenge).toEqual(won.challenge);
  const corrected = verifyMarks(updated, [books[9]], owner);
  expect(playingKeys(corrected)).toEqual(['3']);
  expect(corrected.boards[3]).toEqual(updated.boards[3]);
});

it('과거 복수 진행판은 잠긴 도전을 유지하고, 도전이 없으면 보고 있던 자유판을 유지한다', () => {
  const old: Game = {
    ...active(),
    size: 4,
    boards: { 3: draw(3, []), 4: draw(4, []) },
    auto: { seen: [], queues: { 3: [], 4: [] } },
  };
  const one = syncCompletions(old, [books[0]], owner, 'registration');
  expect(playingKeys(one)).toEqual(['4']);
  expect(score(one.boards[4]).read).toBe(1);
  expect(score(one.boards[3]).read).toBe(0);
  const other = syncCompletions(
    {
      ...old,
      challenge: draw(3, []),
      auto: { seen: [], queues: { 3: [], 4: [], challenge: [] } },
    },
    [],
    owner
  );
  expect(playingKeys(other)).toEqual(['challenge']);
  expect(other.mode).toBe('challenge');
  expect(other.missions?.['3']).toBeUndefined();
});

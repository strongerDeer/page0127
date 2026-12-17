import { describe, expect, it } from 'vitest';

import { createTestBook } from '@/entities/book/model/createTestBook';

import { startChallenge, syncCompletions, toggleAuto } from './autoFill';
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
    completed_year: 2027,
    id: String(i),
    isbn: 'isbn' + i,
  })
);
const empty = () => restore(null, []);
const active = () => toggleAuto(empty(), [], owner);
const reload = (game: Game) => restore(JSON.stringify(game), []);

describe('서재 완독 자동 채우기', () => {
  it('설정 전에 등록한 완독은 제외하고, 읽고 싶어요에서 완독한 책은 같은 칸에서 표시한다', () => {
    const [old, book] = books;
    const game = empty();
    game.boards[3][7] = { ...tilesFor([book], owner)[0], pinned: true };
    const started = toggleAuto(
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
    const start = toggleAuto(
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
  it('선택한 판에만 적용하고 설정을 끈 뒤 등록한 책은 제외한다', () => {
    const game = active();
    game.boards[4] = draw(4, []);
    game.size = 4;
    const initial = syncCompletions(game, books.slice(0, 1), owner);
    const both = toggleAuto(initial, books.slice(0, 1), owner);
    const next = syncCompletions(both, books.slice(0, 2), owner);
    const off = toggleAuto(next, books.slice(0, 2), owner);
    const updated = syncCompletions(reload(off), books.slice(0, 3), owner);
    expect(score(updated.boards[3]).read).toBe(3);
    expect(score(updated.boards[4]).read).toBe(1);
    expect(
      toggleAuto({ ...updated, size: 3 }, books, owner).auto
    ).toBeUndefined();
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
it('연도별 완독일과 완독 연도만 반영하고 연도 미상과 다른 해의 책은 제외한다', () => {
  const library = [
    books[0],
    { ...books[1], completed_date: '2028-01-01', completed_year: null },
    { ...books[2], completed_year: 2028 },
    { ...books[3], completed_year: null },
  ];
  const start = toggleAuto(empty(), [], owner, 2028);
  const game = syncCompletions(start, library, owner, 2028);
  expect(score(game.boards[3]).read).toBe(2);
  expect(new Set(game.auto?.seen)).toEqual(new Set(['1', '2']));
  expect(syncCompletions(active(), library, owner, 2027).auto?.seen).toEqual([
    '0',
  ]);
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
    const started = reload(
      startChallenge(pending, books.slice(0, 2), owner, 2027)
    );
    expect(started.challengeDraft).toBeUndefined();
    expect(started.challenge).toEqual(prepared.challenge);
    expect(score(started.boards[3]).read).toBe(2);
    expect(startChallenge(started, [], owner, 2027)).toBe(started);
    const next = syncCompletions(started, books.slice(0, 3), owner);
    expect(score(next.challenge!).read).toBe(1);
    expect(next.challenge!.find((t) => t?.read)?.id).toBe(books[2].id);
    expect(next.challenge![0]).toEqual(prepared.challenge![0]);
  });
  it('준비 중 자동 채우기를 끄면 다시 열고 시작해도 꺼져 있다', () => {
    const manual = reload(toggleAuto(draft(), [], owner));
    expect(manual.challengeDraft).toBe('manual');
    const started = reload(startChallenge(manual, [], owner, 2027));
    expect(started.auto?.queues).toEqual({ '3': [] });
    expect(started.challengeDraft).toBeUndefined();
    expect(syncCompletions(started, books, owner).challenge).toEqual(
      manual.challenge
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

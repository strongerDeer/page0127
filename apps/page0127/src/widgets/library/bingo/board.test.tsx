import { renderToStaticMarkup } from 'react-dom/server';

import { describe, expect, it } from 'vitest';

import { createTestBook } from '@/entities/book/model/createTestBook';

import { WishlistShelf } from '../WishlistShelf';
import {
  arrangeSelection,
  available,
  candidates,
  draw,
  expandStage,
  manualTile,
  markBook,
  parseGame,
  placement,
  planFill,
  randomSelection,
  readingChoices,
  restore,
  score,
  selectionFor,
  shareTiles,
  sizes,
  storageKey,
  winningLines,
} from './board';

const owner = 'reader';
const books = Array.from({ length: 64 }, (_, i) =>
  createTestBook({
    id: 'book-' + i,
    user_id: owner,
    status: 'want_to_read',
    title: '책 ' + i,
    personal_memo: 'memo',
    one_line_review: 'review',
    cover_image: '/cover-' + i + '.webp',
  })
);
const pool = candidates(books, owner);

describe('2027 독서 빙고', () => {
  it.each([
    [3, 4],
    [4, 5],
    [5, 12],
    [6, 14],
    [7, 24],
    [8, 27],
  ])('%i열 빈 판은 뽑기와 완독 모두 가운데부터 채운다', (n, index) => {
    expect(draw(n, [pool[0]])[index]).toEqual(pool[0]);
    const first = markBook(draw(n, []), pool[0]);
    expect(first[index]).toMatchObject({ id: pool[0].id, read: true });
    expect(markBook(first, pool[1])[index]).toEqual(first[index]);
  });
  it('저장본을 불러올 때 책 메모와 알 수 없는 필드를 제외한다', () => {
    const game = restore(null, pool);
    Object.assign(game.boards[3][1]!, { personal_memo: 'secret' });
    expect(JSON.stringify(parseGame(game))).not.toContain('secret');
    expect(parseGame({ size: 3, boards: { 3: [] } })).toBeNull();
  });
  it('빈 목록에서도 빙고가 허용된 소유자만 기존 판을 열 수 있다', () => {
    const render = (ownerId?: string) =>
      renderToStaticMarkup(
        <WishlistShelf bingoOwnerId={ownerId} books={[]} bookHref={() => ''} />
      );
    expect(render(owner)).toContain('독서 빙고');
    expect(render(owner)).not.toContain('2027 독서 빙고');
    expect(render()).not.toContain('독서 빙고');
    expect(storageKey(owner)).not.toBe(storageKey('other'));
  });
  it('본인 위시리스트에서 중복 회독과 가려진 행을 뺀다', () => {
    const b = books[0];
    expect(
      candidates(
        [
          b,
          { ...b, id: 'reread' },
          { ...books[1], is_masked: true },
          { ...books[2], status: 'reading' },
          { ...books[3], user_id: 'other' },
        ],
        owner
      )
    ).toEqual([pool[0]]);
  });
  it.each(sizes)('%i열 판은 중복 없이 채우고 모든 줄을 센다', (n) => {
    const board = draw(n, pool);
    expect(board).toHaveLength(n * n);
    expect(new Set(board.map((t) => t?.id)).size).toBe(n * n);
    const result = score(board.map((t) => ({ ...t!, read: true })));
    expect(result.wins).toHaveLength(2 * n + 2);
    expect(result.read).toBe(n * n);
    expect(pool.every((t) => !t.read)).toBe(true);
  });
  it('두 대각선이 겹치는 가운데 칸을 지우면 두 줄이 모두 사라진다', () => {
    const board = pool.slice(0, 9).map((t, i) => ({ ...t, read: i % 2 === 0 }));
    expect(score(board)).toEqual({
      read: 5,
      wins: [
        [0, 4, 8],
        [2, 4, 6],
      ],
    });
    board[4].read = false;
    expect(score(board)).toEqual({ read: 4, wins: [] });
  });
  it('다시 뽑을 때 읽은 책·고정 책은 유지하고 부족하면 빈칸을 남긴다', () => {
    const fixed = [
      { ...pool[0], read: true },
      { ...pool[1], pinned: true },
      manualTile('책 2'),
    ];
    const board = draw(3, pool.slice(0, 4), fixed);
    expect(board.slice(0, 3)).toEqual(fixed);
    expect(board.filter(Boolean)).toHaveLength(4);
    expect(board.filter((t) => t?.id === pool[3].id)).toHaveLength(1);
    expect(available([manualTile('  책  2 ')], board)).toHaveLength(0);
    expect(available(pool.slice(0, 5), board)).toEqual([pool[4]]);
  });
  it('남은 칸과 선택할 책을 구분하고 읽은 책·고정·직접 입력과 같은 후보는 뺀다', () => {
    const read = { ...pool[0], read: true };
    const fixed = { ...pool[1], pinned: true };
    const board = [read, fixed, manualTile('책 2'), ...Array(6).fill(null)];
    expect(selectionFor(board, pool.slice(0, 3))).toEqual({
      capacity: 6,
      options: [],
      selected: [],
    });
    expect(selectionFor(board, pool).options).toEqual(pool.slice(3));
    expect(
      selectionFor(
        board.map((t) => t ?? fixed),
        pool
      ).capacity
    ).toBe(0);
    expect(selectionFor(board, []).options).toEqual([]);
    expect(selectionFor(pool.slice(0, 9), pool).selected).toEqual(
      pool.slice(0, 9)
    );
  });
  it.each(sizes)(
    '%i열에서 여러 권을 골라 배치하고 재접속 후 다시 섞어도 고른 책·빈칸·읽음·고정은 유지한다',
    (n) => {
      const original = draw(n, []);
      original[0] = { ...pool[0], read: true };
      original[n] = { ...pool[1], pinned: true };
      original[2] = pool[5];
      const saved = arrangeSelection(original, [pool[2], pool[3], pool[4]]);
      const loaded = restore(
        JSON.stringify({ size: n, boards: { [n]: saved } }),
        pool
      ).boards[n];
      const { selected, options } = selectionFor(loaded, pool.slice(6));
      expect(options.slice(0, 3)).toEqual(selected);
      const mixed = arrangeSelection(loaded, selected);
      for (const result of [saved, loaded, mixed]) {
        expect(result[0]).toEqual(original[0]);
        expect(result[n]).toEqual(original[n]);
        expect(result.filter(Boolean)).toHaveLength(5);
        expect(
          result
            .filter(Boolean)
            .map((t) => t?.id)
            .sort()
        ).toEqual(
          pool
            .slice(0, 5)
            .map((t) => t.id)
            .sort()
        );
      }
      expect(mixed).not.toEqual(loaded);
      expect(original[2]).toEqual(pool[5]);
    }
  );
  it('3×3에서 직접 고른 5권에 4권만 중복 없이 더하고 선택 목록은 바꾸지 않는다', () => {
    const chosen = pool.slice(0, 5);
    const board = draw(3, []);
    const plan = planFill(board, pool, chosen);
    expect(plan.count).toBe(4);
    const result = plan.draw();
    expect(result.slice(0, 5)).toEqual(chosen);
    expect(new Set(result.map((t) => t.id)).size).toBe(9);
    expect(arrangeSelection(board, chosen).filter(Boolean)).toHaveLength(5);
    expect(arrangeSelection(board, result).filter(Boolean)).toHaveLength(9);
  });
  it('읽음·고정·같은 판본·직접 입력 제목을 제외하고 후보가 모자라면 빈칸을 둔다', () => {
    const board = draw(3, []);
    board[0] = { ...pool[0], read: true };
    board[1] = manualTile(pool[1].title);
    board[2] = pool[10];
    const plan = planFill(
      board,
      [...pool.slice(0, 4), { ...pool[2], id: 'other' }],
      [pool[2]]
    );
    expect(plan.count).toBe(1);
    expect(plan.draw()).toEqual([pool[2], pool[3]]);
    const next = arrangeSelection(board, plan.draw());
    expect(next.slice(0, 2)).toEqual(board.slice(0, 2));
    expect(next.filter((t) => !t)).toHaveLength(5);
    expect(planFill(board, [], [pool[2]]).count).toBe(0);
    expect(planFill(board, pool, pool.slice(2, 9)).count).toBe(0);
  });
  it('첫 책은 가운데에 두고 랜덤 선택은 남은 칸 수까지만 한다', () => {
    const board = arrangeSelection(draw(3, []), [pool[0]]);
    expect(board[4]).toEqual(pool[0]);
    expect(board.filter(Boolean)).toHaveLength(1);
    expect(randomSelection(pool.slice(0, 2), 9)).toHaveLength(2);
    expect(new Set(randomSelection(pool, 9)).size).toBe(9);
    expect(arrangeSelection(board, pool)).toBe(board);
  });
  it('교체할 후보는 표지와 제목을 유지하고 현재 판의 같은 ID·ISBN과 직접 입력한 제목을 제외한다', () => {
    const options = available(
      [
        pool[0],
        { ...pool[1], id: '다른 회독' },
        pool[2],
        pool[3],
        { ...pool[4], cover_image: null },
      ],
      [pool[0], pool[1], manualTile(' 책  2 ')]
    );
    expect(options).toEqual([pool[3], { ...pool[4], cover_image: null }]);
  });
  it('완독으로 후보가 사라져도 크기별 판과 진행률을 복원한다', () => {
    const game = restore(null, pool);
    game.boards[3][0]!.read = true;
    expect(pool.every((tile) => !tile.read)).toBe(true);
    game.boards[7] = draw(7, pool);
    game.size = 7;
    const raw = JSON.stringify(game);
    expect(raw).not.toMatch(/memo|review|is_public/);
    expect(restore(raw, [])).toEqual(game);
    expect(restore('{', [])).toEqual({
      size: 3,
      boards: { 3: Array(9).fill(null) },
    });
    expect(
      restore('{"size":3,"boards":{"3":[{}]}}', []).boards[3]
    ).toHaveLength(9);
  });
  it('공유용 입력은 현재 공개된 본인 책에서만 가져오고 삭제·비공개·직접 입력한 제목과 주소를 가린다', () => {
    const library = [
      {
        ...books[0],
        status: 'completed' as const,
        title: '공개',
        cover_image: '/now.webp',
      },
      { ...books[1], is_public: false },
      { ...books[2], user_id: 'other' },
      { ...books[3], is_masked: true },
    ];
    const share = shareTiles(
      [...pool.slice(0, 5), manualTile('직접 쓴 책'), null],
      library,
      owner
    );
    expect(share[0]).toEqual({
      book: { title: '공개', cover_image: '/now.webp', provider_item_id: null },
      read: false,
    });
    expect(share.slice(1, 6)).toEqual(
      Array(5).fill({ book: null, read: false })
    );
    expect(share[6]).toBeNull();
    expect(JSON.stringify(share)).not.toMatch(/memo|review|cover-|직접/);
  });
});

describe('빙고 완성 강조', () => {
  it.each(sizes)(
    '%i열의 가로·세로·두 대각선이 겹쳐도 각 줄을 한 번만 그린다',
    (n) => {
      const marked = Array.from({ length: n * n }, (_, i) => {
        const row = Math.floor(i / n),
          col = i % n;
        return row === 0 || col === 0 || row === col || row + col === n - 1;
      });
      const wins = winningLines(marked);
      const indices = Array.from({ length: n }, (_, i) => i);
      const expected = [
        indices,
        indices.map((i) => i * n),
        indices.map((i) => i * (n + 1)),
        indices.map((i) => (i + 1) * (n - 1)),
      ];
      for (const line of expected) {
        expect(
          wins.filter((row) => row.every((k, i) => k === line[i]))
        ).toHaveLength(1);
      }
      expect(new Set(wins.flat()).size).toBe(marked.filter(Boolean).length);
      marked[0] = false;
      expect(winningLines(marked).flat()).not.toContain(0);
    }
  );
  it('해제한 칸이 포함된 줄만 없앤다', () => {
    const marked = Array.from({ length: 16 }, (_, i) => i < 4 || i % 4 === 0);
    expect(winningLines(marked)).toEqual([
      [0, 1, 2, 3],
      [0, 4, 8, 12],
    ]);
    marked[2] = false;
    expect(winningLines(marked)).toEqual([[0, 4, 8, 12]]);
  });
});

describe('판 크기별 목표 달성과 확장', () => {
  it.each(sizes)(
    '%i× 판은 한 줄 부족하면 확장하지 않고 목표에 도달하면 새 테두리만 채운다',
    (n) => {
      const board = draw(n, pool);
      // Fill n-1 rows. The next cell in column 2 completes just one column.
      const lastRow = n * (n - 1);
      board.forEach((tile, i) => {
        tile!.read = i < lastRow;
      });
      board[lastRow]!.pinned = true;
      board[n * n - 1] = null;
      expect(score(board).wins).toHaveLength(n - 1);
      expect(expandStage(board, pool)).toBe(board);
      board[lastRow + 1]!.read = true;
      expect(score(board).wins).toHaveLength(n);
      const before = structuredClone(board);
      const next = expandStage(board, pool);
      expect(board).toEqual(before);
      if (n === 8) {
        expect(next).toBe(board);
        return;
      }
      expect(next).toHaveLength((n + 1) ** 2);
      before.forEach((t, i) => expect(next[i + Math.floor(i / n)]).toEqual(t));
      expect(next.filter(Boolean)).toHaveLength(next.length - 1);
      expect(new Set(next.map((t) => t?.id)).size).toBe(next.length);
      expect(score(next).read).toBe(score(board).read);
      expect(score(next).wins).toHaveLength(0);
    }
  );
  it('3줄을 한 번에 넘겨도 판을 키우며 목록에 없는 미완독 책과 빈칸도 보존한다', () => {
    const board = draw(3, pool);
    board.forEach((t, i) => {
      t!.read = i < 7;
    });
    expect(score(board).wins.length).toBeGreaterThan(3);
    const next = expandStage(board, []);
    expect(next[9]).toEqual(board[7]);
    expect(next[10]).toEqual(board[8]);
    expect(next.filter((t) => !t)).toHaveLength(7);
  });
});

describe('도전 모드', () => {
  it('3×3부터 8×8까지 매 단계의 위치를 유지하고 새 칸만 뽑는다', () => {
    let board = draw(3, pool);
    for (const n of sizes) {
      expect(board.length).toBe(n * n);
      expect(new Set(board.map((t) => t?.isbn)).size).toBe(n * n);
      if (n === 3) expect(expandStage(board, pool)).toBe(board);
      const done = board.map((t) => ({ ...t!, read: true }));
      const next = expandStage(done, pool);
      if (n === 8) {
        expect(next).toBe(done);
        expect(score(done).wins).toHaveLength(18);
        break;
      }
      expect(score(next).read).toBe(n * n);
      done.forEach((tile, i) =>
        expect(next[i + Math.floor(i / n)]).toEqual(tile)
      );
      board = next;
    }
  });
  it('자유 모드의 기존 저장본과 도전 모드를 따로 복원한다', () => {
    const free = restore(null, pool);
    const challenge = draw(3, []);
    challenge[1] = manualTile('한 권');
    const game = { ...free, mode: 'challenge', challenge };
    expect(restore(JSON.stringify(game), [])).toEqual(game);
    expect(restore(JSON.stringify({ ...game, challenge: [null] }), [])).toEqual(
      free
    );
  });
  it('0권에서 직접 입력해 9권을 읽으면 빈칸 7개로 확장한다', () => {
    let board = draw(3, []);
    for (let i = 0; i < 9; i++)
      board = markBook(board, manualTile('한 권 ' + i));
    expect(score(board).read).toBe(9);
    const next = expandStage(board, []);
    expect(next.filter((t) => !t)).toHaveLength(7);
    expect(markBook(next, pool[0])[3]?.read).toBe(true);
    expect(markBook(next, manualTile('한권0'))).toBe(next);
  });
  it('목록에 없는 책은 빈칸, 미고정 미완독 칸 순으로 들어가고 기존 책은 제자리에서 표시한다', () => {
    const board = draw(3, pool.slice(0, 9));
    board[0]!.pinned = true;
    board[1]!.read = true;
    expect(placement(board, pool[45])).toBe(2);
    const next = markBook(board, pool[45]);
    expect(next[2]).toEqual({ ...pool[45], read: true });
    expect(next[0]).toBe(board[0]);
    expect(next[1]).toBe(board[1]);
    expect(placement(next, board[0]!)).toBe(0);
    expect(markBook(next, board[0]!)[0]).toMatchObject({
      read: true,
      pinned: true,
    });
    expect(markBook(next, pool[45])).toBe(next);
    const fixed = next.map((t) => ({ ...t!, pinned: true }));
    expect(markBook(fixed, pool[60])).toBe(fixed);
    next[8] = null;
    expect(placement(next, pool[60])).toBe(8);
  });
  it('위시리스트 없이도 내 완독·독서 중인 책을 골라 표시하고 다른 사람 책과 중복 회독을 제외한다', () => {
    const board = draw(3, []);
    const choices = readingChoices(
      board,
      [
        { ...books[0], status: 'reading' },
        { ...books[1], status: 'completed' },
        { ...books[1], id: 'again' },
        { ...books[2], user_id: 'other' },
        { ...books[3], is_masked: true },
      ],
      owner
    );
    expect(choices).toEqual([pool[1], pool[0]]);
    const next = markBook(board, choices[0]);
    expect(score(next).read).toBe(1);
    expect(readingChoices(next, [], owner)[0]).toEqual(next[4]);
    expect(books[1].status).toBe('want_to_read');
  });
});

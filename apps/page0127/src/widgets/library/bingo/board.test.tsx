import { renderToStaticMarkup } from 'react-dom/server';

import { describe, expect, it } from 'vitest';

import { createTestBook } from '@/entities/book/model/createTestBook';

import { WishlistShelf } from '../WishlistShelf';
import {
  available,
  candidates,
  draw,
  manualTile,
  restore,
  score,
  segments,
  shareTiles,
  sizes,
  storageKey,
  winningLines,
} from './board';

const owner = 'reader';
const books = Array.from({ length: 50 }, (_, i) =>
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
  it('빈 목록에서도 소유자만 기존 판을 열 수 있다', () => {
    const render = (ownerId?: string) =>
      renderToStaticMarkup(
        <WishlistShelf ownerId={ownerId} books={[]} bookHref={() => ''} />
      );
    expect(render(owner)).toContain('2027 독서 빙고');
    expect(render()).not.toContain('2027 독서 빙고');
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
      expect(segments(wins)).toEqual(
        expect.arrayContaining([
          { x1: 0.5, y1: 0.5, x2: n - 0.5, y2: 0.5 },
          { x1: 0.5, y1: 0.5, x2: 0.5, y2: n - 0.5 },
          { x1: 0.5, y1: 0.5, x2: n - 0.5, y2: n - 0.5 },
          { x1: n - 0.5, y1: 0.5, x2: 0.5, y2: n - 0.5 },
        ])
      );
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

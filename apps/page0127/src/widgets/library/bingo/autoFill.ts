import { type Book, compareCompleted } from '@/entities/book';

import {
  type Board,
  type Game,
  markBook,
  sameBook,
  type Tile,
  tilesFor,
} from './board';

export const boardKey = (game: Game) =>
  game.mode === 'challenge' ? 'challenge' : String(game.size);

function completions(library: Book[], owner: string) {
  return library.filter(
    (b) => b.user_id === owner && !b.is_masked && b.status === 'completed'
  );
}

export function toggleAuto(game: Game, library: Book[], owner: string): Game {
  const key = boardKey(game);
  const queues = { ...game.auto?.queues };
  if (queues[key]) delete queues[key];
  else queues[key] = [];
  if (!Object.keys(queues).length) {
    const next = { ...game };
    delete next.auto;
    return next;
  }
  const seen = game.auto?.seen ?? completions(library, owner).map((b) => b.id);
  return { ...game, auto: { seen, queues } };
}

// One-way import. The cursor follows registration, not the date the reader chose.
// Mark existing tiles before replacing suggestions so a batch cannot displace its own matches.
function fill(board: Board, books: Book[], owner: string) {
  const rest: Tile[] = [];
  const tiles = tilesFor(books, owner);
  const wait: string[] = [];
  let next = board;
  for (const tile of tiles) {
    if (board.some((t) => t && sameBook(t, tile))) next = markBook(next, tile);
    else rest.push(tile);
  }
  for (const tile of rest) {
    const updated = markBook(next, tile);
    if (updated === next && tile.id) wait.push(tile.id);
    next = updated;
  }
  return { board: next, wait };
}

export function syncCompletions(
  game: Game,
  library: Book[],
  owner: string
): Game {
  if (!game.auto) return game;
  const { seen, queues } = game.auto;
  const rows = completions(library, owner);
  const known = new Set(seen);
  const added = rows
    .filter((b) => !known.has(b.id))
    .sort((a, b) => compareCompleted(a, b, 'asc'));
  const changed = added.length > 0;
  if (!changed && !Object.values(queues).some((ids) => ids.length)) return game;
  const byId = new Map(rows.map((b) => [b.id, b]));
  const next = { ...game, boards: { ...game.boards } };
  const pending = { ...queues };
  let dirty = changed;
  for (const [key, ids] of Object.entries(queues)) {
    const board =
      key === 'challenge' ? game.challenge : game.boards[Number(key)];
    if (!board) continue;
    const waiting = ids.flatMap((id) => byId.get(id) ?? []);
    const result = fill(board, [...waiting, ...added], owner);
    if (key === 'challenge') next.challenge = result.board;
    else next.boards[Number(key)] = result.board;
    pending[key] = result.wait;
    if (board !== result.board || result.wait.length !== ids.length)
      dirty = true;
  }
  return dirty
    ? {
        ...next,
        auto: { seen: [...seen, ...added.map((b) => b.id)], queues: pending },
      }
    : game;
}

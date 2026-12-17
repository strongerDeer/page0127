import {
  compareCompleted,
  getCompletedYear,
} from '@/entities/book/model/completedWhen';

import {
  type Board,
  type Game,
  markBook,
  sameBook,
  type ShelfBook,
  type Tile,
  tilesFor,
} from './board';
import { firstEdition } from './edition';

import type { Book } from '@/entities/book';

export type CompletionRow = ShelfBook &
  Pick<Book, 'status' | 'completed_date' | 'completed_year' | 'created_at'>;
export const boardKey = (game: Game) =>
  game.mode === 'challenge' ? 'challenge' : String(game.size);

function completions(library: CompletionRow[], owner: string, edition: number) {
  return library.filter(
    (b) =>
      b.user_id === owner &&
      !b.is_masked &&
      b.status === 'completed' &&
      getCompletedYear(b) === edition
  );
}

export function toggleAuto(
  game: Game,
  library: CompletionRow[],
  owner: string,
  edition = firstEdition
): Game {
  const key = boardKey(game);
  if (key === 'challenge' && game.challengeDraft) {
    return {
      ...game,
      challengeDraft: game.challengeDraft === 'auto' ? 'manual' : 'auto',
    };
  }
  const queues = { ...game.auto?.queues };
  if (queues[key]) delete queues[key];
  else queues[key] = [];
  if (!Object.keys(queues).length) {
    const next = { ...game };
    delete next.auto;
    return next;
  }
  const seen =
    game.auto?.seen ?? completions(library, owner, edition).map((b) => b.id);
  return { ...game, auto: { seen, queues } };
}

export function startChallenge(
  game: Game,
  library: CompletionRow[],
  owner: string,
  edition: number
): Game {
  if (game.mode !== 'challenge' || !game.challengeDraft || !game.challenge)
    return game;
  const { challengeDraft, ...started } = game;
  if (challengeDraft === 'manual') return started;
  // Process outstanding registrations on other boards before enrolling this one.
  return toggleAuto(
    syncCompletions(started, library, owner, edition),
    library,
    owner,
    edition
  );
}

// One-way import. Only new registrations in the board's completion year are eligible.
// Mark existing tiles before replacing suggestions so a batch cannot displace its own matches.
function fill(board: Board, books: CompletionRow[], owner: string) {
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
  library: CompletionRow[],
  owner: string,
  edition = firstEdition,
  source: 'library' | 'registration' = 'library'
): Game {
  if (!game.auto) return game;
  const { seen, queues } = game.auto;
  const rows = completions(library, owner, edition);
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
    const waiting =
      source === 'registration' ? [] : ids.flatMap((id) => byId.get(id) ?? []);
    const result = fill(board, [...waiting, ...added], owner);
    if (key === 'challenge') next.challenge = result.board;
    else next.boards[Number(key)] = result.board;
    // A registration only contains newly saved rows. Missing IDs are still waiting.
    pending[key] =
      source === 'registration' ? [...ids, ...result.wait] : result.wait;
    if (board !== result.board || pending[key].length !== ids.length)
      dirty = true;
  }
  return dirty
    ? {
        ...next,
        auto: { seen: [...seen, ...added.map((b) => b.id)], queues: pending },
      }
    : game;
}

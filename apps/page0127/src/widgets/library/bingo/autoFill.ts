import { toKstDateKey } from '@/shared/lib/date';

import {
  compareCompleted,
  getCompletedYear,
} from '@/entities/book/model/completedWhen';

import {
  type Board,
  expandStage,
  type Game,
  markBook,
  type Mission,
  sameBook,
  score,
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

// A draft has no active queue. Dates belong to the individual board, not the account.
export function startMission(
  game: Game,
  library: CompletionRow[],
  owner: string,
  edition = firstEdition,
  now = new Date()
): Game {
  const key = boardKey(game);
  if (game.auto?.queues[key]) return game;
  const next = syncCompletions(game, library, owner, edition, 'library', now);
  const started = { ...next };
  if (key === 'challenge') delete started.challengeDraft;
  const seen =
    started.auto?.seen ?? completions(library, owner, edition).map((b) => b.id);
  const queues = {
    ...started.auto?.queues,
    [key]: [...(next.missions?.[key]?.waiting ?? [])],
  };
  const today = toKstDateKey(now);
  const startedOn = today < edition + '-01-01' ? edition + '-01-01' : today;
  const active = {
    ...started,
    auto: { seen, queues },
    missions: { ...next.missions, [key]: { startedOn } },
  };
  return syncCompletions(active, library, owner, edition, 'library', now);
}

export function nextMission(game: Game, pool: Tile[]): Game {
  const key = boardKey(game);
  const challenge = key === 'challenge';
  const board = challenge ? game.challenge! : game.boards[game.size];
  const size = Math.sqrt(board.length) + 1;
  if (
    !game.auto?.queues[key] ||
    size > 8 ||
    score(board).wins.length < size - 1
  )
    return game;
  if (!challenge && game.boards[size]) return { ...game, size };
  const next = expandStage(board, pool);
  const draft: Game = challenge
    ? { ...game, challenge: next }
    : { ...game, size, boards: { ...game.boards, [size]: next } };
  const missions = { ...game.missions };
  const waiting = game.auto.queues[key];
  delete missions[boardKey(draft)];
  if (waiting.length) missions[boardKey(draft)] = { waiting };
  draft.missions = missions;
  if (challenge) {
    const queues = { ...game.auto.queues };
    delete queues.challenge;
    if (Object.keys(queues).length) draft.auto = { ...game.auto, queues };
    else delete draft.auto;
  }
  return draft;
}

export function completionLabel(mission?: Mission) {
  if (!mission?.startedOn || !mission.finishedOn) return '';
  const days =
    1 +
    (Date.parse(mission.finishedOn) - Date.parse(mission.startedOn)) / 86400000;
  return (days === 1 ? '하루' : days + '일') + ' 만에 빙고 완료!';
}

// The whole library is available on open. A PATCH notification contains only one
// changed book and must never be used to discard other marks.
export function verifyMarks(
  game: Game,
  library: CompletionRow[],
  owner: string,
  edition: number
) {
  const records = tilesFor(completions(library, owner, edition), owner);
  let result = game;
  const boards: Record<string, Board> = { ...game.boards };
  if (game.challenge) boards.challenge = game.challenge;
  for (const [key, board] of Object.entries(boards)) {
    const used = new Set<Tile>();
    let changed = false;
    const verified = board.map((t) => {
      if (!t?.read) return t;
      const match = records.find((row) => !used.has(row) && sameBook(t, row));
      if (match) {
        used.add(match);
        return t;
      }
      changed = true;
      return { ...t, read: false };
    });
    if (!changed) continue;
    if (result === game) result = { ...game, boards: { ...game.boards } };
    if (key === 'challenge') result.challenge = verified;
    else result.boards[Number(key)] = verified;
  }
  // Drop an invalidated completion from the seen set so a corrected record can count again.
  if (result !== game && result.auto) {
    const ids = new Set(completions(library, owner, edition).map((b) => b.id));
    result.auto = {
      ...result.auto,
      seen: result.auto.seen.filter((id) => ids.has(id)),
    };
  }
  return result;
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
  source: 'library' | 'registration' = 'library',
  now = new Date()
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
    const mission = next.missions?.[key];
    if (
      mission?.startedOn &&
      !mission.finishedOn &&
      score(result.board).wins.length >= Math.sqrt(board.length)
    ) {
      const today = toKstDateKey(now);
      next.missions = {
        ...next.missions,
        [key]: {
          ...mission,
          finishedOn: today < mission.startedOn ? mission.startedOn : today,
        },
      };
      dirty = true;
    }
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

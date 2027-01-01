import { toKstDateKey } from '@/shared/lib/date';

import { compareCompleted } from '@/entities/book/model/completedWhen';

import {
  type Board,
  draw,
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

import type { Book } from '@/entities/book';

export type CompletionRow = ShelfBook &
  Pick<Book, 'status' | 'completed_date' | 'completed_year' | 'created_at'>;
export const boardKey = (game: Game) =>
  game.mode === 'challenge' ? 'challenge' : String(game.size);

// Finished boards keep their queues for stage expansion. Only boards below
// their line goal are in progress, regardless of which draft is on screen.
export function playingKeys(game: Game) {
  return Object.keys(game.auto?.queues ?? {}).filter((key) => {
    const board =
      key === 'challenge' ? game.challenge : game.boards[Number(key)];
    return board && score(board).wins.length < Math.sqrt(board.length);
  });
}

export function showBoard(game: Game, key: string): Game {
  return key === 'challenge'
    ? { ...game, mode: 'challenge' }
    : { ...game, mode: 'free', size: Number(key) };
}

// Old clients allowed simultaneous starts. Keep the locked challenge first,
// otherwise the selected free board. Only redundant unfinished boards reset.
function singleBoard(game: Game, preferred?: string): Game {
  const keys = playingKeys(game);
  if (keys.length < 2) return game;
  const keep =
    [preferred, 'challenge', String(game.size)].find(
      (key) => key && keys.includes(key)
    ) ?? keys[0];
  let next = game;
  for (const key of keys) {
    if (key !== keep) next = restartBoard(showBoard(next, key), []);
  }
  return showBoard(next, keep);
}

// Boards have no year. A completion counts from the day its board started
// (2026-12-24 HJ). Year-only records count only when registered in that year,
// i.e. "I finished it this year but not sure of the day".
export function completionDay(
  b: Pick<Book, 'completed_date' | 'completed_year' | 'created_at'>
): string | null {
  if (b.completed_date) return b.completed_date.slice(0, 10);
  if (!b.completed_year || !b.created_at) return null;
  const registered = toKstDateKey(new Date(b.created_at));
  return registered.startsWith(b.completed_year + '-') ? registered : null;
}

function completions(library: CompletionRow[], owner: string, since?: string) {
  return library.filter((b) => {
    if (b.user_id !== owner || b.is_masked || b.status !== 'completed')
      return false;
    const day = completionDay(b);
    return !!day && (!since || day >= since);
  });
}

// The first day whose completions this board accepts.
export const countsFrom = (game: Game, key: string) =>
  game.missions?.[key]?.countsFrom ?? game.missions?.[key]?.startedOn;

// A draft has no active queue. Dates belong to the individual board, not the account.
export function startMission(
  game: Game,
  library: CompletionRow[],
  owner: string,
  now = new Date()
): Game {
  const key = boardKey(game);
  if (game.auto?.queues[key] || playingKeys(game).length) return game;
  const from = game.missions?.[key]?.countsFrom;
  const next = syncCompletions(game, library, owner, 'library', now);
  const started = { ...next };
  if (key === 'challenge') delete started.challengeDraft;
  const seen = [
    ...new Set([
      ...(started.auto?.seen ?? []),
      ...completions(library, owner).map((b) => b.id),
    ]),
  ];
  const queues = {
    ...started.auto?.queues,
    [key]: [...(next.missions?.[key]?.waiting ?? [])],
  };
  const active = {
    ...started,
    auto: { seen, queues },
    missions: {
      ...next.missions,
      [key]: {
        startedOn: toKstDateKey(now),
        ...(from ? { countsFrom: from } : {}),
      },
    },
  };
  return syncCompletions(active, library, owner, 'library', now);
}

export function nextMission(game: Game, pool: Tile[]): Game {
  const key = boardKey(game);
  if (playingKeys(game).length) return game;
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
  const from = countsFrom(game, key);
  delete missions[boardKey(draft)];
  missions[boardKey(draft)] = {
    ...(waiting.length ? { waiting } : {}),
    ...(from ? { countsFrom: from } : {}),
  };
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
  owner: string
) {
  let result = game;
  const boards: Record<string, Board> = { ...game.boards };
  if (game.challenge) boards.challenge = game.challenge;
  for (const [key, board] of Object.entries(boards)) {
    const since = countsFrom(game, key);
    const records = tilesFor(completions(library, owner, since), owner);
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
    const ids = new Set(completions(library, owner).map((b) => b.id));
    result.auto = {
      ...result.auto,
      seen: result.auto.seen.filter((id) => ids.has(id)),
    };
  }
  // Correcting an old winning record must not displace a newer active board.
  if (result === game) return game;
  const previous = playingKeys(game);
  return singleBoard(result, previous.length === 1 ? previous[0] : undefined);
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
  source: 'library' | 'registration' = 'library',
  now = new Date()
): Game {
  game = singleBoard(game);
  if (!game.auto) return game;
  const { seen, queues } = game.auto;
  // A single board may still fill beyond its line goal. Once another starts,
  // never send a new completion to both the old board and the new one.
  const keys = Object.keys(queues);
  const key = keys.length === 1 ? keys[0] : playingKeys(game)[0];
  if (!key) return game;
  const rows = completions(library, owner);
  const known = new Set(seen);
  const added = rows
    .filter((b) => !known.has(b.id))
    .sort((a, b) => compareCompleted(a, b, 'asc'));
  const changed = added.length > 0;
  if (!changed && !queues[key].length) return game;
  const byId = new Map(rows.map((b) => [b.id, b]));
  const next = { ...game, boards: { ...game.boards } };
  const pending = { ...queues };
  let dirty = changed;
  const ids = queues[key];
  const board = key === 'challenge' ? game.challenge : game.boards[Number(key)];
  if (!board) return game;
  // Each board only takes completions from its own start day.
  const since = countsFrom(game, key);
  const inPeriod = (b: CompletionRow) => !since || completionDay(b)! >= since;
  const waiting =
    source === 'registration' ? [] : ids.flatMap((id) => byId.get(id) ?? []);
  const result = fill(board, [...waiting, ...added].filter(inPeriod), owner);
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
  return dirty
    ? {
        ...next,
        auto: { seen: [...seen, ...added.map((b) => b.id)], queues: pending },
      }
    : game;
}

// "새로 시작하기": throw away the current mode's board (it is not archived)
// and reopen it as an unstarted draft. The other mode keeps its progress.
export function restartBoard(game: Game, pool: Tile[]): Game {
  const key = boardKey(game);
  const next: Game = { ...game, boards: { ...game.boards } };
  if (key === 'challenge') {
    next.challenge = draw(3, pool);
    delete next.challengeDraft;
  } else next.boards[game.size] = draw(game.size, pool);
  if (next.missions) {
    const missions = { ...next.missions };
    delete missions[key];
    if (Object.keys(missions).length) next.missions = missions;
    else delete next.missions;
  }
  if (next.auto) {
    const queues = { ...next.auto.queues };
    delete queues[key];
    if (Object.keys(queues).length) next.auto = { ...next.auto, queues };
    else delete next.auto;
  }
  return next;
}

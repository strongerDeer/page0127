import {
  playingKeys,
  showBoard,
  syncCompletions,
  verifyMarks,
} from './autoFill';
import {
  type Board,
  type Game,
  parseGame,
  restore,
  storageKey,
  type Tile,
} from './board';
import { bingoSlot } from './edition';

import type { Book } from '@/entities/book';

// A board that reached its goal, copied by the database (reading_bingo_history).
export type BingoRecord = {
  id: number;
  boardKey: string;
  size: number;
  startedOn: string;
  finishedOn: string;
  board: Board;
};

export type AccountState = {
  game: Game | null;
  history: BingoRecord[];
  status: 'loading' | 'saving' | 'saved' | 'conflict' | 'failed' | 'demo';
};

const url = '/api/reading-bingo';
const day = /^\d{4}-\d{2}-\d{2}$/;

function parseHistory(value: unknown): BingoRecord[] {
  if (!Array.isArray(value)) throw new Error('history');
  return value.flatMap((row) => {
    if (
      !Number.isSafeInteger(row?.id) ||
      typeof row.board_key !== 'string' ||
      !Number.isInteger(row.size) ||
      !day.test(row.started_on) ||
      !day.test(row.finished_on)
    )
      return [];
    // Reuse the game validator for the tiles: same shape as a free board.
    const board = parseGame({
      size: row.size,
      boards: { [row.size]: row.board },
    })?.boards[row.size];
    if (!board) return [];
    return [
      {
        id: row.id,
        boardKey: row.board_key,
        size: row.size,
        startedOn: row.started_on,
        finishedOn: row.finished_on,
        board,
      },
    ];
  });
}

// Boards that an old version enrolled automatically have no start day. Under
// per-board play they would count every completion ever, so they return to an
// unstarted draft. Tiles, pins and verified marks stay.
function dropUndatedQueues(game: Game): Game {
  if (!game.auto) return game;
  const queues = { ...game.auto.queues };
  for (const key of Object.keys(queues))
    if (!game.missions?.[key]?.startedOn) delete queues[key];
  if (Object.keys(queues).length === Object.keys(game.auto.queues).length)
    return game;
  const next = { ...game };
  if (Object.keys(queues).length) next.auto = { ...game.auto, queues };
  else delete next.auto;
  return next;
}

// One writer per open shelf. While a write is in flight, retain only the newest
// complete snapshot. A stale device can never silently overwrite another device.
export function accountSession(
  owner: string,
  show: (state: AccountState) => void
) {
  const headers = {
    'x-bingo-owner': owner,
    'content-type': 'application/json',
  };
  const edition = bingoSlot;
  let revision = 0;
  let history: BingoRecord[] = [];
  let current: Game | null = null;
  let pending: Game | null = null;
  let status: AccountState['status'] = 'saved';
  function notify(next: AccountState['status']) {
    status = next;
    show({ game: current, status, history });
  }
  async function flush() {
    notify('saving');
    try {
      while (pending) {
        const snapshot: Game = pending;
        const response = await fetch(url, {
          method: 'PUT',
          headers,
          body: JSON.stringify({ edition, revision, game: snapshot }),
        });
        if (response.status === 409) {
          notify('conflict');
          return;
        }
        if (!response.ok) throw new Error('save');
        const result = await response.json();
        if (
          !Number.isSafeInteger(result.revision) ||
          result.revision <= revision
        )
          throw new Error('revision');
        revision = result.revision;
        if (pending === snapshot) pending = null;
      }
      notify('saved');
    } catch {
      notify('failed');
    }
  }
  function save(game: Game) {
    current = game;
    if (status === 'demo') {
      notify(status);
      return;
    }
    pending = current;
    if (status === 'saving' || status === 'conflict' || status === 'failed') {
      notify(status);
      return;
    }
    void flush();
  }
  async function open(
    pool: Tile[],
    library: Book[],
    reload = false,
    preview = false
  ) {
    if (status === 'saving' || status === 'loading') return;
    if (pending && !reload) {
      notify(status);
      return;
    }
    current = null;
    pending = null;
    notify('loading');
    try {
      const response = await fetch(url, { headers, cache: 'no-store' });
      if (!response.ok) throw new Error('load');
      const result = await response.json();
      if (result.edition !== edition) throw new Error('edition');
      history = parseHistory(result.history);
      if (result.demo) {
        current = restore(null, pool);
        notify('demo');
        return;
      }
      revision = result.revision;
      if (!Number.isSafeInteger(revision) || revision < 0)
        throw new Error('revision');
      let previous: Game;
      let localStorageGame = false;
      if (revision === 0) {
        let legacy = null;
        try {
          legacy = localStorage.getItem(storageKey(owner));
        } catch {
          /* Storage may be disabled. */
        }
        localStorageGame = !!legacy;
        previous = restore(legacy, pool);
      } else {
        const parsed = parseGame(result.game);
        if (!parsed) throw new Error('invalid game');
        previous = parsed;
      }
      const verified = dropUndatedQueues(verifyMarks(previous, library, owner));
      current = syncCompletions(verified, library, owner);
      const running = playingKeys(current)[0];
      const changed = current !== previous;
      if (running) current = showBoard(current, running);
      if (preview) {
        if (!revision && !localStorageGame) current = null;
        notify('saved');
      } else if (!revision || changed) save(current);
      else notify('saved');
    } catch {
      notify('failed');
    }
  }
  return { open, save, retry: flush };
}

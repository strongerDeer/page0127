import { syncCompletions } from './autoFill';
import { type Game, parseGame, restore, storageKey, type Tile } from './board';

import type { Book } from '@/entities/book';

export type AccountState = {
  game: Game | null;
  status: 'loading' | 'saving' | 'saved' | 'conflict' | 'failed' | 'demo';
};

const url = '/api/reading-bingo';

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
  let revision = 0;
  let current: Game | null = null;
  let pending: Game | null = null;
  let status: AccountState['status'] = 'saved';
  function notify(next: AccountState['status']) {
    status = next;
    show({ game: current, status });
  }
  async function flush() {
    notify('saving');
    try {
      while (pending) {
        const snapshot: Game = pending;
        const response = await fetch(url, {
          method: 'PUT',
          headers,
          body: JSON.stringify({ revision, game: snapshot }),
        });
        if (response.status === 409) {
          notify('conflict');
          return;
        }
        if (!response.ok) throw new Error('save');
        const result = await response.json();
        if (result.revision !== revision + 1) throw new Error('revision');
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
      notify('demo');
      return;
    }
    pending = game;
    if (status === 'saving' || status === 'conflict' || status === 'failed') {
      notify(status);
      return;
    }
    void flush();
  }
  async function open(pool: Tile[], library: Book[], reload = false) {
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
      if (result.demo) {
        current = restore(null, pool);
        notify('demo');
        return;
      }
      revision = result.revision;
      if (!Number.isSafeInteger(revision) || revision < 0)
        throw new Error('revision');
      let previous: Game;
      if (revision === 0) {
        let legacy = null;
        try {
          legacy = localStorage.getItem(storageKey(owner));
        } catch {
          /* Storage may be disabled. */
        }
        previous = restore(legacy, pool);
      } else {
        const parsed = parseGame(result.game);
        if (!parsed) throw new Error('invalid game');
        previous = parsed;
      }
      current = syncCompletions(previous, library, owner);
      if (!revision || current !== previous) save(current);
      else notify('saved');
    } catch {
      notify('failed');
    }
  }
  return { open, save, retry: flush };
}

import { syncCompletions, verifyMarks } from './autoFill';
import { type Game, parseGame, restore, storageKey, type Tile } from './board';
import { firstEdition } from './edition';

import type { Book } from '@/entities/book';

export type AccountState = {
  game: Game | null;
  edition: number;
  currentYear: number;
  nextYear?: number;
  years: number[];
  status:
    'loading' | 'saving' | 'saved' | 'conflict' | 'failed' | 'demo' | 'archive';
};

const url = '/api/reading-bingo';

// One writer per open shelf. While a write is in flight, retain only the newest
// complete snapshot. A stale device can never silently overwrite another device.
export function accountSession(
  owner: string,
  show: (state: AccountState) => void,
  initialYear = firstEdition
) {
  const headers = {
    'x-bingo-owner': owner,
    'content-type': 'application/json',
  };
  let revision = 0;
  let edition = Math.max(firstEdition, initialYear);
  let currentYear = edition;
  let nextYear: number | undefined;
  let years: number[] = [];
  let current: Game | null = null;
  let pending: Game | null = null;
  let status: AccountState['status'] = 'saved';
  function notify(next: AccountState['status']) {
    status = next;
    show({ game: current, status, edition, currentYear, nextYear, years });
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
          const conflict = await response.json().catch(() => null);
          if (Number.isInteger(conflict?.currentYear)) {
            currentYear = conflict.currentYear;
            nextYear = conflict.nextYear;
          }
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
    if (status === 'demo' || status === 'archive') {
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
    year?: number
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
      const response = await fetch(
        year === undefined ? url : url + '?year=' + year,
        { headers, cache: 'no-store' }
      );
      if (!response.ok) throw new Error('load');
      const result = await response.json();
      if (
        !Number.isInteger(result.edition) ||
        !Number.isInteger(result.currentYear) ||
        result.edition < firstEdition ||
        (result.nextYear !== undefined &&
          result.nextYear !== result.currentYear + 1) ||
        result.edition > (result.nextYear ?? result.currentYear) ||
        !Array.isArray(result.years)
      )
        throw new Error('edition');
      edition = result.edition;
      currentYear = result.currentYear;
      nextYear = result.nextYear;
      years = result.years;
      if (result.demo) {
        current = restore(null, pool);
        notify('demo');
        return;
      }
      revision = result.revision;
      if (!Number.isSafeInteger(revision) || revision < 0)
        throw new Error('revision');
      if (edition < currentYear) {
        const snapshot = parseGame(result.game);
        if (!snapshot || !revision) throw new Error('missing archive');
        current = snapshot;
        notify('archive');
        return;
      }
      let previous: Game;
      if (revision === 0) {
        let legacy = null;
        try {
          if (edition === firstEdition)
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
      let verified = verifyMarks(
        previous,
        edition === currentYear ? library : [],
        owner,
        edition
      );
      // Older free boards enrolled automatically just by opening the preview.
      // Require an explicit start for them, retaining the layout and any pins.
      if (edition > currentYear && verified.auto) {
        const auto = verified.auto;
        const queues = { ...auto.queues };
        // An enrolled challenge already started in the old UI. A preview
        // cannot count any reading before January 1, even if it enrolled earlier.
        if (queues.challenge && !verified.missions?.challenge?.startedOn) {
          verified = {
            ...verified,
            missions: {
              ...verified.missions,
              challenge: { startedOn: edition + '-01-01' },
            },
          };
        }
        for (const key of Object.keys(queues)) {
          if (key !== 'challenge' && !verified.missions?.[key]?.startedOn)
            delete queues[key];
        }
        if (
          Object.keys(queues).length !==
          Object.keys(verified.auto.queues).length
        ) {
          verified = { ...verified };
          if (Object.keys(queues).length) verified.auto = { ...auto, queues };
          else delete verified.auto;
        }
      }
      current =
        edition === currentYear
          ? syncCompletions(verified, library, owner, edition)
          : verified;
      if (!revision || current !== previous) save(current);
      else notify('saved');
    } catch {
      notify('failed');
    }
  }
  return { open, save, retry: flush };
}

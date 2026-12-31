import type { Book } from '@/entities/book';

export const sizes = [3, 4, 5, 6, 7, 8];
export const storageKey = (owner: string) => 'page0127:bingo:2027:v1:' + owner;

// Never persist Book rows (including notes, recommendations or visibility).
export type Cover = Pick<Book, 'title' | 'cover_image' | 'provider_item_id'>;
export type ShelfBook = Cover &
  Pick<Book, 'id' | 'isbn' | 'user_id' | 'is_masked'>;
export type Tile = Cover & {
  id: string | null;
  isbn: string;
  pinned: boolean;
  read: boolean;
};
export type Board = (Tile | null)[];
// Keep v1's size and boards for free play. Challenge has one expanding board.
export type Mission = {
  startedOn?: string;
  // Completions count from this day (defaults to startedOn). A stage opened from
  // a finished board keeps the first board's day so carried marks stay valid.
  countsFrom?: string;
  finishedOn?: string;
  waiting?: string[];
};
export type Game = {
  missions?: Record<string, Mission>;
  size: number;
  boards: Record<number, Board>;
  mode?: 'free' | 'challenge';
  challenge?: Board;
  // Older snapshots have no draft marker and remain playable.
  challengeDraft?: 'auto' | 'manual';
  // One snapshot of completed row IDs per owner, with a separate queue per opted-in board.
  auto?: { seen: string[]; queues: Record<string, string[]> };
};

const cover = ({ title, cover_image, provider_item_id }: Cover): Cover => ({
  title,
  cover_image: cover_image ?? null,
  provider_item_id: provider_item_id ?? null,
});
export const manualTile = (title: string): Tile => ({
  id: null,
  isbn: '',
  title: title.trim(),
  cover_image: null,
  provider_item_id: null,
  pinned: true,
  read: false,
});
export function tilesFor(books: ShelfBook[], owner: string) {
  const seen = new Set<string>();
  return books.flatMap((book): Tile[] => {
    const key = book.isbn || book.id;
    if (book.user_id !== owner || book.is_masked || seen.has(key)) return [];
    seen.add(key);
    return [
      {
        ...cover(book),
        id: book.id,
        isbn: book.isbn || '',
        read: false,
        pinned: false,
      },
    ];
  });
}

export function candidates(books: Book[], owner: string) {
  return tilesFor(
    books.filter((b) => b.status === 'want_to_read'),
    owner
  );
}

export const normalized = (title: string) =>
  title.normalize('NFKC').replace(/\s+/g, '').toLowerCase();
export function available(pool: Tile[], board: Board) {
  const ids = new Set(board.flatMap((t) => (t?.id ? [t.id] : [])));
  const isbns = new Set(board.flatMap((t) => (t?.isbn ? [t.isbn] : [])));
  const titles = new Set(
    board.flatMap((t) => (t ? [normalized(t.title)] : []))
  );
  const manualTitles = new Set(
    board.flatMap((t) => (t && !t.id ? [normalized(t.title)] : []))
  );
  return pool.filter(
    (t) =>
      !(t.id && ids.has(t.id)) &&
      !(t.isbn && isbns.has(t.isbn)) &&
      !(t.id ? manualTitles : titles).has(normalized(t.title))
  );
}

// The upper-left of the four central cells is the anchor on even boards.
const center = (size: number) => Math.floor((size - 1) / 2) * (size + 1);

function shuffled<T>(items: T[]) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export function draw(size: number, pool: Tile[], previous: Board = []): Board {
  const fixed = Array.from({ length: size * size }, (_, i) => {
    const tile = previous[i];
    return tile?.pinned || tile?.read ? tile : null;
  });
  const choices = shuffled(available(pool, fixed));
  if (!fixed.some(Boolean) && choices.length)
    fixed[center(size)] = choices.pop()!;
  return fixed.map((tile) => {
    const book = tile ?? choices.pop();
    return book ? { ...book } : null;
  });
}

// Carry the books, not their old lines. Only pinned coordinates survive a resize.
export function expandStage(board: Board, pool: Tile[]): Board {
  const n = Math.sqrt(board.length);
  const size = n + 1;
  if (!sizes.includes(size) || score(board).wins.length < n) return board;
  const fixed: Board = Array(size ** 2).fill(null);
  const loose: Tile[] = [];
  const previous: number[] = [];
  board.forEach((tile, i) => {
    if (!tile) return;
    const next = i + Math.floor(i / n);
    if (tile.pinned) fixed[next] = tile;
    else {
      loose.push(tile);
      previous.push(next);
    }
  });
  const slots = fixed.flatMap((tile, i) => (tile ? [] : [i]));
  const extras = shuffled(available(pool, board)).slice(
    0,
    slots.length - loose.length
  );
  const place = (indices: number[]) => {
    const result = [...fixed];
    loose.forEach((tile, i) => {
      result[indices[i]] = tile;
    });
    return result;
  };
  for (let attempt = 0; attempt < 24; attempt++) {
    const indices = shuffled(slots);
    if (
      loose.length &&
      loose.every((tile, i) => !tile.read || indices[i] === previous[i]) &&
      loose.some((t) => t.read)
    )
      continue;
    const next = place(indices);
    if (score(next).wins.length >= size) continue;
    extras.forEach((t, i) => {
      next[indices[loose.length + i]] = t;
    });
    return next;
  }
  // Even with an unlucky draw, keep a blank/unread outer edge so no line is complete.
  const next = place(shuffled(previous));
  return next.map((tile) => tile ?? extras.pop() ?? null);
}

export function sameBook(t: Tile, book: Tile) {
  if (!t.id || !book.id) return normalized(book.title) === normalized(t.title);
  return t.id === book.id || (!!book.isbn && t.isbn === book.isbn);
}
export function placement(board: Board, book: Tile) {
  const index = board.findIndex((t) => t && sameBook(t, book));
  if (index !== -1) return index;
  if (!board.some(Boolean)) return center(Math.sqrt(board.length));
  const empty = board.indexOf(null);
  return empty !== -1
    ? empty
    : board.findIndex((t) => t && !t.pinned && !t.read);
}

export function markBook(board: Board, book: Tile): Board {
  const index = placement(board, book);
  if (index === -1 || board[index]?.read) return board;
  const existing = board[index];
  const same = existing && sameBook(existing, book);
  return board.map((tile, i) =>
    i === index ? { ...(same ? existing : book), read: true } : tile
  );
}

// One source of truth for the score, screen highlights and PNG.
export function bingoLines(n: number) {
  const lines: number[][] = [];
  const add = (start: number, step: number) => {
    lines.push(Array.from({ length: n }, (_, i) => start + i * step));
  };
  for (let i = 0; i < n; i++) {
    add(i * n, 1);
    add(i, n);
  }
  add(0, n + 1);
  add(n - 1, n - 1);
  return lines;
}

export function winningLines(marked: boolean[]) {
  return bingoLines(Math.sqrt(marked.length)).filter((line) =>
    line.every((i) => marked[i])
  );
}

export function score(board: Board) {
  const marked = board.map((t) => !!t?.read);
  return {
    wins: winningLines(marked),
    read: marked.filter(Boolean).length,
  };
}

export function parseGame(value: unknown): Game | null {
  if (!value || typeof value !== 'object') return null;
  try {
    const { size, boards, mode, challenge, challengeDraft, auto, missions } =
      value as Game;
    if (!boards || Array.isArray(boards)) return null;
    const nullable = (s: unknown) => s === null || typeof s === 'string';
    const valid = (t: Tile | null) =>
      t === null ||
      (nullable(t.id) &&
        typeof t.title === 'string' &&
        typeof t.isbn === 'string' &&
        nullable(t.cover_image) &&
        nullable(t.provider_item_id) &&
        typeof t.read === 'boolean' &&
        typeof t.pinned === 'boolean');
    if (
      sizes.includes(size) &&
      boards[size] &&
      Object.keys(boards).every((k) => {
        const n = Number(k);
        return (
          String(n) === k &&
          sizes.includes(n) &&
          Array.isArray(boards[n]) &&
          boards[n].length === n * n &&
          boards[n].every(valid)
        );
      })
    ) {
      // Only transfer fields used by the board, even when importing older browser data.
      const clean = (board: Board): Board =>
        board.map(
          (t) =>
            t && {
              id: t.id,
              isbn: t.isbn,
              title: t.title,
              cover_image: t.cover_image,
              provider_item_id: t.provider_item_id,
              pinned: t.pinned,
              read: t.read,
            }
        );
      const restored: Game = {
        size,
        boards: Object.fromEntries(
          Object.entries(boards).map(([key, board]) => [key, clean(board)])
        ),
      };
      if (
        Array.isArray(challenge) &&
        sizes.includes(Math.sqrt(challenge.length)) &&
        challenge.every(valid)
      ) {
        restored.challenge = clean(challenge);
        if (
          (challengeDraft === 'auto' || challengeDraft === 'manual') &&
          challenge.length === 9 &&
          !challenge.some((tile) => tile?.read)
        )
          restored.challengeDraft = challengeDraft;
        restored.mode = mode === 'challenge' ? 'challenge' : 'free';
      }
      const ids = (value: unknown): value is string[] =>
        Array.isArray(value) && value.every((id) => typeof id === 'string');
      if (
        ids(auto?.seen) &&
        auto.queues &&
        typeof auto.queues === 'object' &&
        !Array.isArray(auto.queues)
      ) {
        const entries = Object.entries(auto.queues).filter(
          (pair): pair is [string, string[]] => {
            const [key, queue] = pair;
            return (
              ids(queue) &&
              (key === 'challenge'
                ? !!restored.challenge && !restored.challengeDraft
                : sizes.some((n) => key === String(n) && !!boards[n]))
            );
          }
        );
        if (entries.length)
          restored.auto = {
            seen: auto.seen,
            queues: Object.fromEntries(entries),
          };
      }
      if (missions && typeof missions === 'object') {
        const date = (d?: string): d is string =>
          typeof d === 'string' &&
          /^\d{4}-\d{2}-\d{2}$/.test(d) &&
          Number.isFinite(Date.parse(d)) &&
          new Date(d).toISOString().startsWith(d);
        const clean: Record<string, Mission> = {};
        for (const [key, m] of Object.entries(missions)) {
          if (
            !m ||
            !(key === 'challenge'
              ? restored.challenge
              : Object.hasOwn(boards, key))
          )
            continue;
          const from = date(m.countsFrom) ? m.countsFrom : undefined;
          if (restored.auto?.queues[key] && date(m.startedOn)) {
            clean[key] = { startedOn: m.startedOn };
            if (from && from <= m.startedOn) clean[key].countsFrom = from;
            if (date(m.finishedOn) && m.finishedOn >= m.startedOn)
              clean[key].finishedOn = m.finishedOn;
          } else {
            const waiting = ids(m.waiting) && m.waiting.length;
            if (waiting || from)
              clean[key] = {
                ...(waiting ? { waiting: m.waiting } : {}),
                ...(from ? { countsFrom: from } : {}),
              };
          }
        }
        if (Object.keys(clean).length) restored.missions = clean;
      }
      return restored;
    }
  } catch {
    return null;
  }
  return null;
}

export function restore(
  raw: string | null,
  pool: Tile[],
  initialize?: (game: Game) => Game
): Game {
  if (raw) {
    try {
      const parsed = parseGame(JSON.parse(raw));
      if (parsed) return parsed;
    } catch {
      /* Ignore broken legacy browser data. */
    }
  }
  const game = { size: 3, boards: { 3: draw(3, pool) } };
  return initialize ? initialize(game) : game;
}

// ISBN identifies a catalog selection, not permission to share a personal row.
// Exclude catalog editions that overlap an owner's hidden record before lookup.
export function shareableCatalogIsbns(
  board: Board,
  library: Book[],
  owner: string
) {
  const hidden = library.filter(
    (book) =>
      book.user_id === owner && (book.is_public !== true || book.is_masked)
  );
  const hiddenIsbns = new Set(hidden.map((book) => book.isbn));
  const hiddenProviderIds = new Set(
    hidden.map((book) => book.provider_item_id)
  );
  return [
    ...new Set(
      board.flatMap((tile) =>
        tile &&
        /^\d{13}$/.test(tile.isbn) &&
        tile.id === 'catalog:' + tile.isbn &&
        !hiddenIsbns.has(tile.isbn) &&
        !(tile.provider_item_id && hiddenProviderIds.has(tile.provider_item_id))
          ? [tile.isbn]
          : []
      )
    ),
  ];
}

// Use fresh public metadata only. No title or URL from the saved tile.
export type ShareTile = { book: Cover | null; read: boolean } | null;
export function shareTiles(
  board: Board,
  library: Book[],
  owner: string,
  catalog?: ReadonlyMap<string, Cover>
): ShareTile[] {
  const visible = new Map(
    library
      .filter(
        (b) => b.user_id === owner && b.is_public === true && !b.is_masked
      )
      .map((b) => [b.id, b])
  );
  const catalogIsbns =
    catalog && new Set(shareableCatalogIsbns(board, library, owner));
  const hiddenProviderIds = new Set(
    library.flatMap((book) =>
      book.user_id === owner &&
      (book.is_public !== true || book.is_masked) &&
      book.provider_item_id
        ? [book.provider_item_id]
        : []
    )
  );
  return board.map((tile) => {
    if (!tile) return null;
    const row = tile.id && visible.get(tile.id);
    const publicEdition =
      tile.id === 'catalog:' + tile.isbn && catalogIsbns?.has(tile.isbn)
        ? catalog?.get(tile.isbn)
        : null;
    const book =
      row ||
      (publicEdition &&
      !(
        publicEdition.provider_item_id &&
        hiddenProviderIds.has(publicEdition.provider_item_id)
      )
        ? publicEdition
        : null);
    return { read: tile.read, book: book ? cover(book) : null };
  });
}

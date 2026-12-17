import type { Book } from '@/entities/book';

export const lineGoal = 3;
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
export type Game = {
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

// Keep the saved tiles even if their wishlist entries have since disappeared.
export function selectionFor(board: Board, pool: Tile[]) {
  const selected = board.filter((t): t is Tile => !!t && !t.read && !t.pinned);
  const capacity = board.filter((t) => !t?.read && !t?.pinned).length;
  return {
    selected,
    capacity,
    options: [...selected, ...available(pool, board)],
  };
}

function shuffled<T>(items: T[]) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export function randomSelection(options: Tile[], capacity: number) {
  return shuffled(options).slice(0, capacity);
}

// Only the current wishlist can supply extras, never an old snapshot or the library fallback.
export function planFill(board: Board, wishlist: Tile[], chosen: Tile[]) {
  const fixed = board.filter((t) => t?.read || t?.pinned);
  const remaining = available(wishlist, [...fixed, ...chosen]);
  const spaces = Math.max(0, board.length - fixed.length - chosen.length);
  const count = Math.min(spaces, remaining.length);
  return {
    count,
    draw: () => [...chosen, ...randomSelection(remaining, count)],
  };
}

// Shuffle only the chosen set. No other wishlist book can fill a spare cell.
export function arrangeSelection(board: Board, selected: Tile[]): Board {
  const fixed = board.map((t) => (t?.read || t?.pinned ? t : null));
  const free = fixed.flatMap((t, i) => (t ? [] : [i]));
  const chosen = available(selected, fixed);
  if (chosen.length > free.length) return board;
  const slots = shuffled(free);
  if (!fixed.some(Boolean) && chosen.length) {
    const anchor = center(Math.sqrt(board.length));
    slots.splice(slots.indexOf(anchor), 1);
    slots.unshift(anchor);
  }
  const books = shuffled(chosen);
  // A shuffle should visibly change the board even for just two books.
  if (
    books.length > 1 &&
    books.every((book, i) => {
      const previous = board[slots[i]];
      return previous && sameBook(previous, book);
    })
  ) {
    [books[0], books[1]] = [books[1], books[0]];
  }
  books.forEach((book, i) => {
    fixed[slots[i]] = book;
  });
  return fixed;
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

// A stage expands along the right and bottom edges without reflowing the old rows.
export function expandStage(board: Board, pool: Tile[]): Board {
  const n = Math.sqrt(board.length);
  if (!sizes.includes(n + 1) || score(board).wins.length < lineGoal)
    return board;
  // Preserve unread choices and deliberate gaps as well as pinned and read books.
  const extras = shuffled(available(pool, board));
  return Array.from({ length: (n + 1) ** 2 }, (_, i) => {
    const row = Math.floor(i / (n + 1));
    const column = i % (n + 1);
    if (row < n && column < n) return board[row * n + column];
    return extras.pop() ?? null;
  });
}

export function readingChoices(board: Board, library: Book[], owner: string) {
  // Keep original tiles even after a book leaves the wishlist. Prefer recent completions.
  const existing = board.filter((t): t is Tile => t !== null);
  const completed = library
    .filter((b) => b.status === 'completed')
    .sort((a, b) =>
      (b.completed_date ?? b.created_at).localeCompare(
        a.completed_date ?? a.created_at
      )
    );
  const extras = available(tilesFor([...completed, ...library], owner), board);
  return [
    ...existing.filter((t) => !t.read),
    ...extras,
    ...existing.filter((t) => t.read),
  ];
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
export function winningLines(marked: boolean[]) {
  const n = Math.sqrt(marked.length);
  const lines: number[][] = [];
  const check = (start: number, step: number) => {
    const indices = Array.from({ length: n }, (_, i) => start + i * step);
    if (indices.every((i) => marked[i])) lines.push(indices);
  };
  for (let i = 0; i < n; i++) {
    check(i * n, 1);
    check(i, n);
  }
  check(0, n + 1);
  check(n - 1, n - 1);
  return lines;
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
    const { size, boards, mode, challenge, challengeDraft, auto } =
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

// Build the export from current public rows only. No title or URL from local storage.
export type ShareTile = { book: Cover | null; read: boolean } | null;
export function shareTiles(
  board: Board,
  library: Book[],
  owner: string
): ShareTile[] {
  const visible = new Map(
    library
      .filter(
        (b) => b.user_id === owner && b.is_public === true && !b.is_masked
      )
      .map((b) => [b.id, b])
  );
  return board.map((tile) => {
    if (!tile) return null;
    const row = tile.id && visible.get(tile.id);
    return { read: tile.read, book: row ? cover(row) : null };
  });
}

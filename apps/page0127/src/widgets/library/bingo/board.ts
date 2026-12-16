import type { Book } from '@/entities/book';

export const sizes = [3, 4, 5, 6, 7];
export const storageKey = (owner: string) => 'page0127:bingo:2027:v1:' + owner;

// Never persist Book rows (including notes, recommendations or visibility).
export type Cover = Pick<Book, 'title' | 'cover_image' | 'provider_item_id'>;
export type Tile = Cover & {
  id: string | null;
  isbn: string;
  pinned: boolean;
  read: boolean;
};
export type Board = (Tile | null)[];
export type Game = { size: number; boards: Record<number, Board> };

const cover = ({ title, cover_image, provider_item_id }: Book): Cover => ({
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
export function candidates(books: Book[], owner: string) {
  const seen = new Set<string>();
  return books.flatMap((book): Tile[] => {
    const key = book.isbn || book.id;
    if (
      book.user_id !== owner ||
      book.status !== 'want_to_read' ||
      book.is_masked ||
      seen.has(key)
    )
      return [];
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

const normalized = (title: string) =>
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

export function draw(size: number, pool: Tile[], previous: Board = []): Board {
  const fixed = Array.from({ length: size * size }, (_, i) => {
    const tile = previous[i];
    return tile?.pinned || tile?.read ? tile : null;
  });
  const choices = available(pool, fixed);
  for (let i = choices.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [choices[i], choices[j]] = [choices[j], choices[i]];
  }
  return fixed.map((tile) => {
    const book = tile ?? choices.pop();
    return book ? { ...book } : null;
  });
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

// Coordinates in grid units. Covers are painted above the connecting strokes.
export function segments(lines: number[][]) {
  return lines.map((line) => {
    const n = line.length;
    const first = line[0],
      last = line[n - 1];
    return {
      x1: (first % n) + 0.5,
      y1: Math.floor(first / n) + 0.5,
      x2: (last % n) + 0.5,
      y2: Math.floor(last / n) + 0.5,
    };
  });
}

export function score(board: Board) {
  const marked = board.map((t) => !!t?.read);
  return {
    wins: winningLines(marked),
    read: marked.filter(Boolean).length,
  };
}

export function restore(raw: string | null, pool: Tile[]): Game {
  if (raw) {
    try {
      const { size, boards } = JSON.parse(raw);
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
            sizes.includes(n) &&
            Array.isArray(boards[k]) &&
            boards[k].length === n * n &&
            boards[k].every(valid)
          );
        })
      )
        return { size, boards };
    } catch {
      /* A damaged local copy should not block opening the game. */
    }
  }
  return { size: 3, boards: { 3: draw(3, pool) } };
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

export const ringPath =
  'M68 8 C48 3 19 14 10 40 C-1 72 23 96 56 93 C86 90 100 64 90 36 C81 10 53 2 31 14';
export const ringAngle = (i: number) => [0, 24, -32, 48, -17][i % 5];

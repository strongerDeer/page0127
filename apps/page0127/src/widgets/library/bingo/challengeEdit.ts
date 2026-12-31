import { available, type Board, type Tile } from './board';

import type { ProviderBook } from '@/entities/book';

export function catalogBingoTile(book: ProviderBook): Tile {
  return {
    // Keep catalog editions on the existing ISBN/ID matching path. A null
    // ID is reserved for manual titles, which match by title instead.
    id: 'catalog:' + book.isbn,
    isbn: book.isbn,
    title: book.title,
    cover_image: book.coverImage || null,
    provider_item_id: book.providerItemId,
    pinned: true,
    read: false,
  };
}

export function replaceUnreadTile(board: Board, index: number, tile: Tile) {
  if (
    !(index in board) ||
    board[index]?.read ||
    !available([tile], board).length
  )
    return board;
  return board.map((cell, i) =>
    i === index ? { ...tile, pinned: true, read: false } : cell
  );
}

export function swapUnreadTiles(board: Board, from: number, to: number) {
  if (
    from === to ||
    !(from in board) ||
    !(to in board) ||
    !board[from] ||
    board[from]?.read ||
    board[to]?.read
  )
    return board;
  return board.map((tile, i) =>
    i === from ? board[to] : i === to ? board[from] : tile
  );
}

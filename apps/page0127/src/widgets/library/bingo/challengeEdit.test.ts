import { describe, expect, it } from 'vitest';

import { createTestBook } from '@/entities/book/model/createTestBook';

import {
  type Board,
  manualTile,
  parseGame,
  sameBook,
  shareTiles,
  tilesFor,
} from './board';
import {
  catalogBingoTile,
  replaceUnreadTile,
  swapUnreadTiles,
} from './challengeEdit';

import type { ProviderBook } from '@/entities/book';

const owner = 'reader';
const [read, unread] = tilesFor(
  [
    createTestBook({ id: 'read', user_id: owner, title: '완독한 책' }),
    createTestBook({ id: 'reading', user_id: owner, title: '읽는 중인 책' }),
  ],
  owner
);
const edition: ProviderBook = {
  isbn: '9788932474272',
  title: '같은 제목',
  subTitle: null,
  author: '작가',
  publisher: '출판사',
  pubDate: null,
  description: '',
  category: '',
  coverImage: 'https://example.com/cover.jpg',
  spineImage: null,
  backImage: null,
  page: null,
  toc: null,
  dimensions: null,
  source: 'yes24',
  providerItemId: '123',
  providerLink: '',
};

describe('도전판 편집', () => {
  const initial: Board = [
    { ...read, read: true },
    unread,
    null,
    ...Array(6).fill(null),
  ];
  it('미완독 책끼리 또는 빈칸에 옮기고 완독 칸은 보호한다', () => {
    expect(swapUnreadTiles(initial, 1, 2).slice(0, 3)).toEqual([
      initial[0],
      null,
      unread,
    ]);
    expect(swapUnreadTiles(initial, 0, 1)).toBe(initial);
    expect(swapUnreadTiles(initial, 1, 0)).toBe(initial);
  });
  it('교체 시 기존 완독을 보존하고 새 책을 고정하며 중복은 막는다', () => {
    const tile = catalogBingoTile(edition);
    const edited = replaceUnreadTile(initial, 1, tile);
    expect(edited.slice(0, 3)).toEqual([initial[0], tile, null]);
    expect(replaceUnreadTile(edited, 2, { ...tile, id: 'shelf-copy' })).toBe(
      edited
    );
    expect(replaceUnreadTile(initial, 0, tile)).toBe(initial);
  });
  it('같은 판본의 완독만 연결하며 외부 표지는 공유에서 가린다', () => {
    const tile = catalogBingoTile(edition);
    const library = [
      createTestBook({
        id: 'different',
        user_id: owner,
        title: edition.title,
        isbn: '9788932474258',
      }),
      createTestBook({
        id: 'matching',
        user_id: owner,
        title: '표기 수정된 제목',
        isbn: edition.isbn,
        is_public: true,
      }),
    ];
    const [different, matching] = tilesFor(library, owner);
    expect(sameBook(tile, different)).toBe(false);
    expect(sameBook(tile, matching)).toBe(true);
    expect(sameBook(manualTile(edition.title), different)).toBe(true);
    const edited = replaceUnreadTile(initial, 1, tile);
    expect(shareTiles(edited, library, owner)[1]).toEqual({
      read: false,
      book: null,
    });
    const game = {
      mode: 'challenge',
      size: 3,
      boards: { 3: initial },
      challenge: edited,
      missions: { challenge: { startedOn: '2026-12-25' } },
      auto: { seen: ['read'], queues: { challenge: [] } },
    };
    expect(parseGame(JSON.parse(JSON.stringify(game)))).toEqual(game);
  });
});

import { describe, expect, it } from 'vitest';

import { createTestBook } from '@/entities/book/model/createTestBook';

import {
  type Board,
  manualTile,
  parseGame,
  sameBook,
  shareableCatalogIsbns,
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
  it('같은 판본의 완독만 연결하며 확인되지 않은 표지는 공유에서 가린다', () => {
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
  it('저장된 전체 도서 칸은 공개 표지로만 그리며 비공개 기록과 직접 입력을 보호한다', () => {
    const second = { ...edition, isbn: '9788932474258', providerItemId: '456' };
    const verified = new Map([
      [
        edition.isbn,
        {
          title: '공개 제목 1',
          cover_image: '/public-1.png',
          provider_item_id: '123',
        },
      ],
      [
        second.isbn,
        {
          title: '공개 제목 2',
          cover_image: '/public-2.png',
          provider_item_id: '456',
        },
      ],
    ]);
    const draft: Board = [
      catalogBingoTile(edition),
      catalogBingoTile(second),
      { ...catalogBingoTile(edition), id: 'private-row' },
      manualTile('숨긴 직접 입력'),
      ...Array(5).fill(null),
    ];
    const board = parseGame(
      JSON.parse(JSON.stringify({ size: 3, boards: { 3: draft } }))
    )!.boards[3];
    const otherUser = createTestBook({
      isbn: second.isbn,
      user_id: 'other',
      is_public: false,
    });
    expect(shareableCatalogIsbns(board, [otherUser], owner)).toEqual([
      edition.isbn,
      second.isbn,
    ]);
    expect(
      shareTiles(board, [otherUser], owner, verified)
        .slice(0, 4)
        .map((tile) => tile?.book)
    ).toEqual([
      verified.get(edition.isbn),
      verified.get(second.isbn),
      null,
      null,
    ]);
    const privateRow = createTestBook({
      id: 'private-row',
      isbn: edition.isbn,
      user_id: owner,
      is_public: false,
    });
    const maskedAlias = createTestBook({
      isbn: 'another-isbn',
      provider_item_id: second.providerItemId,
      user_id: owner,
      is_masked: true,
    });
    expect(
      shareableCatalogIsbns(board, [privateRow, maskedAlias], owner)
    ).toEqual([]);
    expect(
      shareTiles(board, [privateRow, maskedAlias], owner, verified)
        .slice(0, 4)
        .map((tile) => tile?.book)
    ).toEqual([null, null, null, null]);
    const withoutProviderId = [
      { ...catalogBingoTile(second), provider_item_id: null },
    ];
    expect(
      shareTiles(withoutProviderId, [maskedAlias], owner, verified)[0]?.book
    ).toBeNull();
  });
});

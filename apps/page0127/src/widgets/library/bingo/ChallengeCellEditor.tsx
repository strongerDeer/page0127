'use client';

import { useId, useState } from 'react';

import { CoverImage } from '@repo/ui';

import { searchBooks } from '@/shared/api/book';

import { type Book, type ProviderBook, toCoverSource } from '@/entities/book';

import {
  available,
  type Board,
  normalized,
  type Tile,
  tilesFor,
} from './board';
import {
  catalogBingoTile,
  replaceUnreadTile,
  swapUnreadTiles,
} from './challengeEdit';

import styles from './bingo.module.css';

type Source = 'shelf' | 'catalog' | 'move';
type Option = { tile: Tile; details: string };

export const ChallengeCellEditor = ({
  board,
  index,
  library,
  owner,
  onCancel,
  onSave,
}: {
  board: Board;
  index: number;
  library: Book[];
  owner: string;
  onCancel: () => void;
  onSave: (board: Board) => void;
}) => {
  const [source, setSource] = useState<Source>('shelf');
  const [shelfQuery, setShelfQuery] = useState('');
  const [catalogQuery, setCatalogQuery] = useState('');
  const [results, setResults] = useState<ProviderBook[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [searchFailed, setSearchFailed] = useState(false);
  const [selection, setSelection] = useState<string | null>(null);
  const [destination, setDestination] = useState('');
  const radioGroup = useId();
  const destinationId = radioGroup + '-destination';
  const current = board[index];
  const shelf = library.filter(
    (book) => book.status === 'want_to_read' || book.status === 'reading'
  );
  const byId = new Map(shelf.map((book) => [book.id, book]));
  const shelfTiles = tilesFor(shelf, owner);
  const shelfByIsbn = new Map(
    shelfTiles.filter((tile) => tile.isbn).map((tile) => [tile.isbn, tile])
  );
  const shelfOptions = shelfTiles.flatMap((tile) => {
    const book = tile.id ? byId.get(tile.id) : undefined;
    if (
      !book ||
      !normalized(tile.title + ' ' + book.author).includes(
        normalized(shelfQuery)
      )
    )
      return [];
    return [
      {
        tile,
        details: [
          book.author,
          book.publisher,
          book.status === 'reading' ? '읽는 중' : '읽고 싶어요',
        ]
          .filter(Boolean)
          .join(' · '),
      },
    ];
  });
  const catalogOptions = (results ?? []).map((book) => ({
    tile: shelfByIsbn.get(book.isbn) ?? catalogBingoTile(book),
    details: [book.author, book.publisher, book.pubDate?.slice(0, 4), book.isbn]
      .filter(Boolean)
      .join(' · '),
  }));
  const options: Option[] = (
    source === 'shelf' ? shelfOptions : catalogOptions
  ).filter(({ tile }) => available([tile], board).length > 0);
  const chosen = options.find(({ tile }) => tile.id === selection);
  const next =
    source === 'move' && destination !== ''
      ? swapUnreadTiles(board, index, Number(destination))
      : source !== 'move' && chosen
        ? replaceUnreadTile(board, index, chosen.tile)
        : board;

  function changeSource(value: Source) {
    setSelection(null);
    setDestination('');
    setSource(value);
  }

  async function findBooks() {
    const query = catalogQuery.trim();
    if (!query || searching) return;
    setSelection(null);
    setSearchFailed(false);
    setResults(null);
    setSearching(true);
    try {
      const found = await searchBooks(query, { includeCatalog: true });
      const byIsbn = new Map<string, ProviderBook>();
      for (const book of [...(found.catalogItems ?? []), ...found.items]) {
        if (book.isbn && !byIsbn.has(book.isbn)) byIsbn.set(book.isbn, book);
      }
      setResults([...byIsbn.values()]);
    } catch {
      setSearchFailed(true);
    } finally {
      setSearching(false);
    }
  }

  return (
    <div className={styles.editor}>
      <b data-panel-start tabIndex={-1}>
        {index + 1}번 칸 {current ? '편집 · ' + current.title : '책 추가'}
      </b>
      <div
        className={styles.editSources}
        role='group'
        aria-label='칸 편집 방법'
      >
        <button
          aria-pressed={source === 'shelf'}
          onClick={() => changeSource('shelf')}
        >
          내 서재
        </button>
        <button
          aria-pressed={source === 'catalog'}
          onClick={() => changeSource('catalog')}
        >
          전체 도서
        </button>
        {current && (
          <button
            aria-pressed={source === 'move'}
            onClick={() => changeSource('move')}
          >
            위치 바꾸기
          </button>
        )}
      </div>
      {source === 'move' ? (
        <div className={styles.moveField}>
          <label htmlFor={destinationId}>바꿀 위치</label>
          <select
            id={destinationId}
            value={destination}
            onChange={(event) => setDestination(event.target.value)}
          >
            <option value=''>다른 칸을 선택하세요</option>
            {board.map((tile, i) =>
              i !== index && !tile?.read ? (
                <option key={i} value={i}>
                  {i + 1}번 · {tile?.title ?? '빈칸'}
                </option>
              ) : null
            )}
          </select>
        </div>
      ) : (
        <>
          {source === 'shelf' ? (
            <input
              type='search'
              className={styles.editQuery}
              aria-label='내 서재에서 책 검색'
              placeholder='읽고 싶어요·읽는 중에서 제목 또는 저자 검색'
              value={shelfQuery}
              onChange={(event) => {
                setSelection(null);
                setShelfQuery(event.target.value);
              }}
            />
          ) : (
            <form
              className={styles.editSearch}
              onSubmit={(event) => {
                event.preventDefault();
                void findBooks();
              }}
            >
              <input
                type='search'
                className={styles.editQuery}
                aria-label='전체 도서에서 책 검색'
                placeholder='제목, 저자 또는 ISBN'
                value={catalogQuery}
                disabled={searching}
                onChange={(event) => {
                  setSelection(null);
                  setResults(null);
                  setSearchFailed(false);
                  setCatalogQuery(event.target.value);
                }}
              />
              <button
                type='submit'
                disabled={searching || !catalogQuery.trim()}
              >
                검색
              </button>
            </form>
          )}
          {searching && source === 'catalog' && (
            <p role='status'>도서를 찾고 있어요.</p>
          )}
          {searchFailed && source === 'catalog' && (
            <p role='alert'>검색에 실패했어요. 다시 시도해 주세요.</p>
          )}
          {!options.length && (source === 'shelf' || results) && (
            <p role='status'>선택할 수 있는 책이 없어요.</p>
          )}
          {!!options.length && (
            <div
              className={styles.editOptions}
              role='radiogroup'
              aria-label='책 선택'
            >
              {options.map(({ tile, details }) => (
                <label key={tile.id}>
                  <input
                    type='radio'
                    name={radioGroup}
                    checked={tile.id === selection}
                    onChange={() => setSelection(tile.id)}
                  />
                  <CoverImage
                    {...toCoverSource(tile)}
                    alt=''
                    small
                    loading='lazy'
                    width={38}
                    height={44}
                  />
                  <span>
                    {tile.title}
                    <small>{details}</small>
                  </span>
                </label>
              ))}
            </div>
          )}
          <p>선택한 책은 이 칸에 고정돼요.</p>
        </>
      )}
      <div className={styles.actions}>
        <button onClick={onCancel}>취소</button>
        <button
          className={styles.primary}
          disabled={next === board}
          onClick={() => onSave(next)}
        >
          {source === 'move' ? '위치 저장' : current ? '교체 저장' : '추가하기'}
        </button>
      </div>
    </div>
  );
};

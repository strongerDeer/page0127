'use client';

import { useEffect, useState } from 'react';

import * as Dialog from '@radix-ui/react-dialog';
import { CoverImage } from '@repo/ui';
import { Download, Grid3X3, Pencil, Pin, Plus, Shuffle, X } from 'lucide-react';

import { type Book, toCoverSource } from '@/entities/book';

import {
  available,
  type Board,
  candidates,
  draw,
  type Game,
  manualTile,
  restore,
  ringAngle,
  ringPath,
  score,
  segments,
  shareTiles,
  sizes,
  storageKey,
  type Tile,
} from './board';

import styles from './bingo.module.css';

type Props = { owner: string; books: Book[]; library: Book[] };

export const ReadingBingo = ({ owner, books, library }: Props) => {
  const [game, setGame] = useState<Game | null>(null);
  const [failed, setFailed] = useState(false);
  const pool = candidates(books, owner);
  const key = storageKey(owner);
  function save(next: Game) {
    setGame(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }
  function open() {
    try {
      if (failed && game) save(game);
      else save(restore(localStorage.getItem(key), pool));
    } catch {
      setGame(game ?? restore(null, pool));
      setFailed(true);
    }
  }
  return (
    <Dialog.Root
      onOpenChange={(show) => {
        if (show) open();
      }}
    >
      <Dialog.Trigger className='mb-4 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-line bg-card text-sm font-semibold text-text-strong'>
        <Grid3X3 size={17} /> 2027 독서 빙고
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className={styles.overlay} />
        <Dialog.Content
          className={styles.paper}
          aria-describedby={undefined}
          data-clarity-mask='true'
        >
          <header>
            <div>
              <strong>page0127.</strong>
              <Dialog.Title>2027 독서 빙고</Dialog.Title>
            </div>
            <Dialog.Close aria-label='빙고 닫기'>
              <X size={21} />
            </Dialog.Close>
          </header>
          {game && (
            <Play
              game={game}
              save={save}
              pool={pool}
              owner={owner}
              library={library}
            />
          )}
          {failed && (
            <p role='alert'>
              브라우저 저장이 차단됐어요. 나가면 변경 사항이 사라질 수 있어요.
            </p>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
};

const Play = ({
  game,
  save,
  pool,
  owner,
  library,
}: {
  game: Game;
  save: (game: Game) => void;
  pool: Tile[];
  owner: string;
  library: Book[];
}) => {
  const [edit, setEdit] = useState(false);
  const [selected, select] = useState<number | null>(null);
  const [sharing, share] = useState(false);
  const { size, boards } = game;
  const board = boards[size];
  const { wins, read } = score(board);
  const winning = new Set(wins.flat());

  const update = (next: Board) =>
    save({ size, boards: { ...boards, [size]: next } });
  if (sharing)
    return (
      <Preview
        owner={owner}
        library={library}
        board={board}
        close={() => share(false)}
      />
    );
  if (selected !== null)
    return (
      <Editor
        current={board[selected]}
        pool={pool}
        board={board}
        close={() => select(null)}
        apply={(tile) => {
          update(board.map((t, i) => (i === selected ? tile : t)));
          select(null);
        }}
      />
    );
  return (
    <>
      <div className={styles.sizes} role='group' aria-label='빙고판 크기'>
        {sizes.map((n) => (
          <button
            key={n}
            aria-pressed={size === n}
            onClick={() =>
              save({
                size: n,
                boards: { ...boards, [n]: boards[n] ?? draw(n, pool) },
              })
            }
          >
            {n}×{n}
          </button>
        ))}
      </div>
      <div className={styles.score}>
        <span>읽고 싶어요 {pool.length}권</span>
        <b aria-live='polite'>
          {read}/{board.length}권{' '}
          <span className={styles.badge} data-win={wins.length > 0}>
            {wins.length} 빙고
          </span>
        </b>
      </div>
      <div
        className={styles.grid}
        style={{ gridTemplateColumns: 'repeat(' + size + ',minmax(0,1fr))' }}
      >
        <svg
          className={styles.connections}
          viewBox={'0 0 ' + size + ' ' + size}
          aria-hidden='true'
        >
          {Array.from(winning, (i) => (
            <rect
              key={i}
              x={i % size}
              y={Math.floor(i / size)}
              width={1}
              height={1}
            />
          ))}
          {segments(wins).map((line) => (
            <line pathLength={1} key={JSON.stringify(line)} {...line} />
          ))}
        </svg>
        {board.map((tile, i) => (
          <button
            key={i}
            className={styles.cell}
            data-win={winning.has(i)}
            aria-label={
              i +
              1 +
              '번 ' +
              (tile
                ? tile.title +
                  (tile.pinned ? ' 고정됨' : '') +
                  (edit ? ' 편집' : ' 읽음') +
                  (winning.has(i) ? ' 빙고 완성' : '')
                : '책 추가')
            }
            aria-pressed={tile && !edit ? tile.read : undefined}
            onClick={() => {
              if (!tile || edit) select(i);
              else
                update(
                  board.map((t, j) =>
                    j === i ? { ...tile, read: !tile.read } : t
                  )
                );
            }}
          >
            {tile ? (
              <>
                <BookFace tile={tile} />
                {tile.read && (
                  <svg
                    className={styles.ring}
                    viewBox='0 0 100 100'
                    aria-hidden='true'
                  >
                    <path
                      transform={'rotate(' + ringAngle(i) + ' 50 50)'}
                      pathLength={1}
                      d={ringPath}
                      stroke='currentColor'
                      strokeWidth='3.1'
                      strokeLinecap='round'
                      fill='none'
                    />
                  </svg>
                )}
                {tile.pinned && (
                  <span className={styles.pin}>
                    <Pin size={12} fill='currentColor' />
                  </span>
                )}
              </>
            ) : (
              <Plus size={18} />
            )}
          </button>
        ))}
      </div>
      <p>
        {edit
          ? '책을 눌러 바꾸거나 고정하세요.'
          : '표지를 누르면 읽음 표시, 빈칸을 누르면 책 추가'}
      </p>
      <div className={styles.actions}>
        <button
          disabled={!pool.length || board.every((t) => t?.pinned || t?.read)}
          onClick={() => update(draw(size, pool, board))}
        >
          <Shuffle size={16} />
          다시 뽑기
        </button>
        <button aria-pressed={edit} onClick={() => setEdit(!edit)}>
          <Pencil size={16} />
          {edit ? '편집 완료' : '교체 · 고정'}
        </button>
      </div>
      <button
        className={styles.primary}
        disabled={!board.some(Boolean)}
        onClick={() => share(true)}
      >
        <Download size={17} />
        공유 이미지 저장
      </button>
      <p>
        다시 뽑아도 읽거나 고정한 책은 그대로예요.
        <br />이 브라우저에만 계정·크기별로 저장돼요.
        <br />
        빙고 표시는 실제 독서 기록에 반영되지 않아요.
      </p>
    </>
  );
};

const BookFace = ({ tile }: { tile: Tile }) => {
  return (
    <span className={styles.book}>
      <CoverImage
        {...toCoverSource(tile)}
        small
        alt=''
        width={150}
        height={220}
        loading='eager'
        fallback={
          <span>
            {tile.title.length > 22
              ? tile.title.slice(0, 21) + '…'
              : tile.title}
          </span>
        }
      />
    </span>
  );
};

const Editor = ({
  current,
  pool,
  board,
  close,
  apply,
}: {
  current: Tile | null;
  pool: Tile[];
  board: Board;
  close: () => void;
  apply: (t: Tile | null) => void;
}) => {
  const [title, setTitle] = useState('');
  const [id, setId] = useState('');
  const options = available(pool, board);
  const custom = title.trim() ? manualTile(title) : null;
  const duplicate = custom && !available([custom], board).length;
  const next = custom ?? options.find((t) => t.id === id);
  return (
    <div className={styles.editor}>
      {current ? (
        <>
          <b>{current.title}</b>
          <button
            onClick={() => apply({ ...current, pinned: !current.pinned })}
          >
            <Pin size={16} />
            {current.pinned ? '고정 해제' : '이 자리에 고정'}
          </button>
        </>
      ) : (
        <b>빈칸에 책 추가</b>
      )}
      <label>
        읽고 싶어요에서 선택
        <select
          value={id}
          disabled={!options.length}
          onChange={(e) => {
            setId(e.target.value);
            setTitle('');
          }}
        >
          <option value=''>
            {options.length ? '책 선택' : '남은 책이 없어요'}
          </option>
          {options.map((t) => (
            <option key={t.id} value={t.id!}>
              {t.title}
            </option>
          ))}
        </select>
      </label>
      <label>
        직접 추가
        <input
          placeholder='책 제목'
          autoComplete='off'
          maxLength={80}
          value={title}
          onChange={(e) => {
            setTitle(e.target.value);
            setId('');
          }}
        />
      </label>
      {duplicate ? (
        <p role='alert'>이미 판에 있는 책이에요.</p>
      ) : (
        <p>직접 추가한 책은 자동으로 고정되고 공유할 때 가려져요.</p>
      )}
      {current?.read && <p>교체하거나 비우면 이 칸의 읽음 표시가 사라져요.</p>}
      <div className={styles.actions}>
        <button onClick={close}>취소</button>
        <button
          className={styles.primary}
          disabled={!next || !!duplicate}
          onClick={() => next && apply(next)}
        >
          {current ? '교체하기' : '추가하기'}
        </button>
      </div>
      {current && <button onClick={() => apply(null)}>이 칸 비우기</button>}
    </div>
  );
};

const Preview = ({
  owner,
  library,
  board,
  close,
}: {
  owner: string;
  library: Book[];
  board: Board;
  close: () => void;
}) => {
  const tiles = shareTiles(board, library, owner);
  const hidden = tiles.filter((t) => t && !t.book).length;
  return (
    <Poster
      key={JSON.stringify(tiles)}
      tiles={tiles}
      hidden={hidden}
      close={close}
    />
  );
};

const Poster = ({
  tiles,
  hidden,
  close,
}: {
  tiles: ReturnType<typeof shareTiles>;
  hidden: number;
  close: () => void;
}) => {
  const [url, setUrl] = useState('');
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    import('./poster')
      .then(({ makePoster }) => makePoster(tiles))
      .then((data) => {
        if (active) setUrl(data);
      })
      .catch(() => {
        if (active) setError(true);
      });
    return () => {
      active = false;
    };
  }, [tiles]);
  return (
    <>
      <b>공유 미리보기</b>
      {url ? (
        // eslint-disable-next-line @next/next/no-img-element -- Local PNG, also supports long-press saving.
        <img
          className={styles.preview}
          src={url}
          alt='저장할 독서 빙고 이미지'
        />
      ) : (
        <p role='status'>
          {error
            ? '이미지를 만들지 못했어요. 다시 시도해 주세요.'
            : '표지를 불러오고 있어요…'}
        </p>
      )}
      <p>
        {hidden > 0 && (
          <>
            비공개·직접 추가·공개 미확인 책 {hidden}권을 가렸어요.
            <br />
          </>
        )}
        메모와 추천자는 포함하지 않아요.
      </p>
      {url && <p>저장이 안 되면 이미지를 길게 눌러 주세요.</p>}
      <div className={styles.actions}>
        <button onClick={close}>판으로 돌아가기</button>
        {url && (
          <a
            className={styles.primary}
            href={url}
            download='page0127-bingo-2027.png'
          >
            PNG 저장
          </a>
        )}
      </div>
    </>
  );
};

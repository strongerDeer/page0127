'use client';

import { useEffect, useEffectEvent, useRef, useState } from 'react';

import { useRouter } from 'next/navigation';

import * as Dialog from '@radix-ui/react-dialog';
import { CoverImage } from '@repo/ui';
import {
  ArrowRight,
  Check,
  ChevronDown,
  Download,
  Grid3X3,
  Pencil,
  Pin,
  Plus,
  Search,
  Shuffle,
  SlidersHorizontal,
  Trophy,
  X,
} from 'lucide-react';

import { type Book, toCoverSource } from '@/entities/book';

import { accountSession, type AccountState } from './account';
import { boardKey, syncCompletions, toggleAuto } from './autoFill';
import {
  available,
  type Board,
  candidates,
  draw,
  expandStage,
  type Game,
  manualTile,
  markBook,
  normalized,
  placement,
  readingChoices,
  ringAngle,
  ringPath,
  score,
  segments,
  shareTiles,
  sizes,
  type Tile,
} from './board';
import { ChallengeResult } from './ChallengeResult';
import { firstEdition } from './edition';

import styles from './bingo.module.css';

type Props = { year?: number; owner: string; books: Book[]; library: Book[] };

export const ReadingBingo = ({
  owner,
  books,
  library,
  year = firstEdition,
}: Props) => {
  const [{ game, status, edition, currentYear, years }, show] =
    useState<AccountState>({
      game: null,
      status: 'loading',
      edition: Math.max(firstEdition, year),
      currentYear: Math.max(firstEdition, year),
      years: [],
    });
  const [open, setOpen] = useState(false);
  const [session] = useState(() => accountSession(owner, show, year));
  const pool = candidates(books, owner);
  return (
    <Dialog.Root
      onOpenChange={(show) => {
        setOpen(show);
        if (show) void session.open(pool, library);
      }}
    >
      {!open && game && status === 'saved' && (
        <RefreshShelfBadges game={game} />
      )}
      <Dialog.Trigger className='mb-4 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-line bg-card text-sm font-semibold text-text-strong'>
        <Grid3X3 size={17} /> {currentYear} 독서 빙고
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
              {(status === 'saved' || status === 'saving') && (
                <span className={styles.saved} role='status'>
                  {status === 'saving' ? '저장 중…' : '계정에 저장됨'}
                </span>
              )}
              {status === 'archive' && (
                <span className={styles.saved}>지난 판 · 보기 전용</span>
              )}
              <Dialog.Title>{edition} 독서 빙고</Dialog.Title>
            </div>
            {!!years.length && (
              <select
                className={styles.year}
                aria-label='빙고 연도'
                value={edition}
                disabled={status !== 'saved' && status !== 'archive'}
                onChange={(e) =>
                  session.open(
                    pool,
                    library,
                    false,
                    Number(e.target.value) === currentYear
                      ? undefined
                      : Number(e.target.value)
                  )
                }
              >
                <option value={currentYear}>{currentYear}년</option>
                {years.map((y) => (
                  <option key={y} value={y}>
                    {y}년
                  </option>
                ))}
              </select>
            )}
            <Dialog.Close aria-label='빙고 닫기'>
              <X size={21} />
            </Dialog.Close>
          </header>
          {status === 'loading' && (
            <p role='status'>내 빙고판을 불러오고 있어요.</p>
          )}
          {status === 'demo' && <p>체험 계정의 빙고는 저장되지 않아요.</p>}
          {status === 'failed' && (
            <div role='alert'>
              <p>
                {game
                  ? '저장하지 못했어요. 이 화면을 나가기 전에 다시 시도해 주세요.'
                  : '계정에서 빙고판을 불러오지 못했어요.'}
              </p>
              <button
                onClick={() =>
                  game ? session.retry() : session.open(pool, library)
                }
              >
                다시 시도
              </button>
            </div>
          )}
          {status === 'conflict' && (
            <div role='alert'>
              <p>
                {edition !== currentYear
                  ? edition + '년 빙고가 마감됐어요.'
                  : '다른 기기에서 판이 바뀌어 저장을 멈췄어요.'}{' '}
                다시 불러오면 이 화면의 미저장 변경은 사라져요.
              </p>
              <button onClick={() => session.open(pool, library, true)}>
                {edition !== currentYear
                  ? currentYear + '년 판 열기'
                  : '계정에 저장된 판 불러오기'}
              </button>
            </div>
          )}
          {game && (
            <Play
              key={edition}
              edition={edition}
              game={game}
              status={status}
              save={session.save}
              pool={pool}
              owner={owner}
              library={library}
            />
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
};

// Defer the server shelf refresh until the reader closes the dialog and
// the last save has settled, even if they advance several stages at once.
const RefreshShelfBadges = ({ game }: { game: Game }) => {
  const router = useRouter();
  const refreshed = useRef(false);
  useEffect(() => {
    const boards = Object.values(game.boards);
    if (game.challenge) boards.push(game.challenge);
    if (
      !refreshed.current &&
      ((game.challenge?.length ?? 0) > 9 ||
        boards.some((board) => score(board).wins.length > 0))
    ) {
      refreshed.current = true;
      router.refresh();
    }
  }, [game, router]);
  return null;
};

const Play = ({
  edition,
  game,
  status,
  save,
  pool,
  owner,
  library,
}: {
  game: Game;
  edition: number;
  status: AccountState['status'];
  save: (game: Game) => void;
  pool: Tile[];
  owner: string;
  library: Book[];
}) => {
  const [edit, setEdit] = useState(false);
  const [selected, select] = useState<number | null>(null);
  const [sharing, share] = useState(false);
  const [finding, setFinding] = useState(false);
  const [last, setLast] = useState<{
    previous: Board;
    title: string;
    index: number;
  } | null>(null);
  const { boards } = game;
  const challenge = game.mode === 'challenge';
  const board =
    challenge && game.challenge ? game.challenge : boards[game.size];
  const size = Math.sqrt(board.length);
  const stage = sizes.indexOf(size) + 1;
  const complete = board.every((t) => t?.read);
  const final = stage === sizes.length;
  const empty = !board.some(Boolean);
  const router = useRouter();
  const archived = status === 'archive';
  const tracking = !archived && status !== 'conflict' && !!game.auto;
  const queue = game.auto?.queues[boardKey(game)];
  const enabled = queue !== undefined;

  // Refresh server-provided books on return from a different tab, only while playing.
  useEffect(() => {
    if (!tracking) return;
    const refresh = () => {
      if (document.visibilityState === 'visible') router.refresh();
    };
    refresh();
    document.addEventListener('visibilitychange', refresh);
    return () => document.removeEventListener('visibilitychange', refresh);
  }, [tracking, router]);

  const applyUpdates = useEffectEvent(() => {
    const next = syncCompletions(game, library, owner, edition);
    if (next !== game) {
      setLast(null);
      save(next);
    }
  });
  useEffect(() => {
    if (!tracking || edit || sharing || finding || selected !== null) return;
    const frame = requestAnimationFrame(() => applyUpdates());
    return () => cancelAnimationFrame(frame);
  }, [tracking, library, edit, sharing, finding, selected]);

  const finderButton = (
    <button className={styles.find} onClick={() => setFinding(true)}>
      <Search size={16} />
      읽은 책 찾기
    </button>
  );

  function switchMode(mode: 'free' | 'challenge') {
    if ((mode === 'challenge') === challenge) return;
    setEdit(false);
    setLast(null);
    save({ ...game, mode, challenge: game.challenge ?? draw(3, pool) });
  }
  const { wins, read } = score(board);
  const winning = new Set(wins.flat());
  function update(next: Board) {
    setLast(null);
    const updated = challenge
      ? { ...game, challenge: next }
      : { ...game, boards: { ...boards, [size]: next } };
    save(
      next.length > board.length
        ? syncCompletions(updated, library, owner, edition)
        : updated
    );
  }
  if (finding)
    return (
      <Finder
        board={board}
        owner={owner}
        library={library}
        close={() => setFinding(false)}
        choose={(book) => {
          const next = markBook(board, book);
          if (next === board) return;
          update(next);
          setLast({
            previous: board,
            title: book.title,
            index: placement(board, book),
          });
          setFinding(false);
        }}
      />
    );
  if (sharing)
    return (
      <Preview
        edition={edition}
        owner={owner}
        library={library}
        board={board}
        challenge={challenge}
        close={() => share(false)}
      />
    );
  if (selected !== null)
    return (
      <Editor
        current={board[selected]}
        fromLibrary={!pool.length}
        pool={pool.length ? pool : readingChoices([], library, owner)}
        board={board}
        close={() => select(null)}
        apply={(tile) => {
          update(board.map((t, i) => (i === selected ? tile : t)));
          select(null);
          if (!tile && board.every((t, i) => i === selected || !t))
            setEdit(false);
        }}
      />
    );
  const shareButton = !empty && (
    <button
      className={
        challenge && complete && !final && !archived
          ? styles.saveStage
          : styles.primary
      }
      onClick={() => share(true)}
    >
      <Download size={17} />
      {complete ? '완성한 빙고판 저장' : '공유 이미지 저장'}
    </button>
  );
  const autoFill = !archived && !edit && (
    <button
      role='switch'
      aria-checked={enabled}
      aria-label='새 완독 자동 채우기'
      className={styles.autoFill}
      onClick={() => {
        setLast(null);
        save(
          toggleAuto(
            syncCompletions(game, library, owner, edition),
            library,
            owner,
            edition
          )
        );
      }}
    >
      <span>
        새 완독 자동 채우기
        <small>
          {queue?.length
            ? queue.length +
              '권 대기 · ' +
              (challenge && complete && !final
                ? '다음 단계에서 이어져요'
                : '자리가 나면 채워요')
            : !enabled
              ? (challenge ? '도전 모드' : size + '×' + size + ' 판') +
                ' · 켠 뒤 등록한 ' +
                edition +
                '년 완독부터'
              : '빈칸이 없으면 고정 안 한 미완독 책을 바꿔요.'}
        </small>
      </span>
      <span aria-hidden='true' />
    </button>
  );
  return (
    <>
      <div className={styles.modes} role='group' aria-label='빙고 모드'>
        <button aria-pressed={!challenge} onClick={() => switchMode('free')}>
          <Grid3X3 size={15} />
          자유 모드
        </button>
        <button
          disabled={archived && !game.challenge}
          aria-pressed={challenge}
          onClick={() => switchMode('challenge')}
        >
          <Trophy size={16} />
          도전 모드
        </button>
      </div>
      {challenge ? (
        <>
          <ol className={styles.steps} aria-label='단계별 누적 목표'>
            {sizes.map((n) => (
              <li
                key={n}
                aria-current={size === n ? 'step' : undefined}
                data-done={n < size || (n === size && complete)}
              >
                {n < size || (n === size && complete) ? (
                  <Check size={12} />
                ) : null}
                {n * n}권
              </li>
            ))}
          </ol>
          {complete ? (
            <ChallengeResult size={size} status={status} wins={wins.length} />
          ) : (
            autoFill
          )}
        </>
      ) : (
        <details className={styles.settings}>
          <summary>
            <SlidersHorizontal size={16} aria-hidden='true' />판 설정
            <span>
              {size}×{size}
              {!archived &&
                (queue?.length
                  ? ' · ' + queue.length + '권 대기'
                  : ' · 자동 채우기 ' + (enabled ? '켜짐' : '꺼짐'))}
            </span>
            <ChevronDown size={16} aria-hidden='true' />
          </summary>
          <div className={styles.sizes} role='group' aria-label='빙고판 크기'>
            {sizes.map((n) => (
              <button
                key={n}
                disabled={archived && !boards[n]}
                aria-pressed={size === n}
                onClick={() => {
                  setLast(null);
                  setEdit(false);
                  save({
                    ...game,
                    size: n,
                    boards: { ...boards, [n]: boards[n] ?? draw(n, pool) },
                  });
                }}
              >
                {n}×{n}
              </button>
            ))}
          </div>
          {autoFill}
        </details>
      )}
      {!archived && empty && !edit && (
        <>
          <p>
            읽고 싶은 책을 미리 담지 않아도 돼요.
            <br />
            서재에서 읽은 책을 고르거나 제목을 직접 입력하세요.
          </p>
          {finderButton}
          {!!pool.length && (
            <button onClick={() => update(draw(size, pool))}>
              읽고 싶어요에서 채우기
            </button>
          )}
        </>
      )}
      {!(challenge && complete) && (
        <div className={styles.score}>
          <span>
            {challenge
              ? stage + '단계 · ' + size + '×' + size
              : complete
                ? size + '×' + size + ' 완주'
                : !archived && pool.length
                  ? '읽고 싶어요 ' + pool.length + '권'
                  : '자유 모드 · ' + size + '×' + size}
          </span>
          <b aria-live='polite'>
            {read}/{board.length}권{' '}
            <span className={styles.badge} data-win={wins.length > 0}>
              {wins.length} 빙고
            </span>
          </b>
        </div>
      )}
      <div
        className={styles.grid}
        style={{ gridTemplateColumns: 'repeat(' + size + ',minmax(0,1fr))' }}
      >
        {!complete && wins.length > 0 && (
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
        )}
        {board.map((tile, i) => (
          <button
            key={i}
            disabled={archived}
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
                : archived
                  ? '빈칸'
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
                {tile.read && !complete && (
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
                {tile.pinned && (!complete || edit) && (
                  <span className={styles.pin}>
                    <Pin size={12} fill='currentColor' />
                  </span>
                )}
              </>
            ) : archived ? null : (
              <Plus size={18} />
            )}
          </button>
        ))}
      </div>
      {last && (
        <div role='status' className={styles.notice}>
          <span>
            {last.index + 1}번 칸 · {last.title} 읽음
          </span>
          <button onClick={() => update(last.previous)}>되돌리기</button>
        </div>
      )}
      {challenge && complete ? (
        !archived &&
        !final && (
          <button
            className={styles.primary}
            disabled={status !== 'saved' && status !== 'demo'}
            onClick={() => {
              update(expandStage(board, pool));
              setEdit(false);
            }}
          >
            {size + 1}×{size + 1}로 확장 · {2 * size + 1}권 더 도전{' '}
            <ArrowRight size={16} />
          </button>
        )
      ) : (
        <p>
          {archived
            ? empty
              ? '이 판에 저장된 책이 없어요.'
              : edition + '년에 저장된 마지막 모습이에요.'
            : edit
              ? '책을 눌러 바꾸거나 고정하세요.'
              : challenge
                ? '순서는 자유예요. ' +
                  (board.length - read) +
                  '권 더 읽으면 ' +
                  (final ? '모든 단계 완료!' : '다음 단계로 넘어가요.')
                : complete
                  ? '표지를 누르면 읽음 표시를 취소할 수 있어요.'
                  : '표지를 누르면 읽음 표시, 빈칸을 누르면 책 추가'}
        </p>
      )}
      {!archived && !edit && !complete && !empty && finderButton}
      {complete && shareButton}
      {!archived && !empty && (
        <div
          className={
            complete
              ? styles.finishActions
              : pool.length
                ? styles.actions
                : undefined
          }
        >
          {!!pool.length && !complete && (
            <button
              disabled={board.every((t) => t?.pinned || t?.read)}
              onClick={() => update(draw(size, pool, board))}
            >
              <Shuffle size={16} />
              다시 뽑기
            </button>
          )}
          <button aria-pressed={edit} onClick={() => setEdit(!edit)}>
            <Pencil size={16} />
            {edit ? '편집 완료' : '교체 · 고정'}
          </button>
        </div>
      )}
      {!complete && shareButton}
      {challenge && complete && autoFill}
      {!archived && (
        <p>
          {complete
            ? '완주한 판은 선과 동그라미 없이 저장돼요.'
            : !pool.length
              ? '빈칸을 누르면 앞으로 읽을 책도 추가할 수 있어요.'
              : challenge
                ? '판에 없는 책도 ‘읽은 책 찾기’로 넣을 수 있어요.'
                : '다시 뽑아도 읽거나 고정한 책은 그대로예요.'}
          <br />
          <span>
            {status === 'saving'
              ? '계정에 저장 중…'
              : status === 'saved'
                ? '계정에 저장했어요. 다른 기기에서도 이어 할 수 있어요.'
                : status === 'demo'
                  ? '체험 중에는 저장되지 않아요.'
                  : '저장되지 않았어요. 위의 안내를 확인하세요.'}
          </span>
          <br />
          빙고 표시는 실제 독서 기록에 반영되지 않아요.
          {enabled && (
            <>
              <br />
              판을 닫아도 {edition}년 완독을 등록하면 자동으로 채워요.
              <br />
              완독 연도를 모르는 책은 직접 추가하세요.
            </>
          )}
        </p>
      )}
    </>
  );
};

const Finder = ({
  board,
  owner,
  library,
  choose,
  close,
}: {
  board: Board;
  owner: string;
  library: Book[];
  choose: (book: Tile) => void;
  close: () => void;
}) => {
  const [query, setQuery] = useState('');
  const [limit, show] = useState(24);
  const choices = readingChoices(board, library, owner);
  const hasBooks = board.some(Boolean);
  const search = normalized(query);
  const results = choices.filter((t) => normalized(t.title).includes(search));
  const custom =
    search && !choices.some((t) => normalized(t.title) === search)
      ? manualTile(query)
      : null;
  const room = board.some((t) => !t || (!t.pinned && !t.read));
  return (
    <div className={styles.editor}>
      <div className={styles.findHead}>
        <b>읽은 책 찾기</b>
        <button onClick={close}>판으로 돌아가기</button>
      </div>
      <input
        type='search'
        value={query}
        onChange={(e) => {
          setQuery(e.target.value);
          show(24);
        }}
        aria-label='서재에서 책 제목 검색'
        placeholder='제목 검색 또는 직접 입력'
        maxLength={80}
        autoComplete='off'
      />
      <p>
        {!choices.length
          ? '제목을 입력하고 아래 버튼을 눌러 첫 책을 표시하세요.'
          : !hasBooks
            ? '읽은 책을 선택하면 빈칸에 표지와 읽음 표시가 함께 들어가요.'
            : room
              ? '판에 있는 책은 그 자리에서 표시해요. 새 책은 빈칸부터 채우고, 자리가 없으면 고정하지 않은 미완독 책을 바꿔요.'
              : '새 책을 넣으려면 아직 읽지 않은 책의 고정을 먼저 풀어 주세요.'}
      </p>
      <div className={styles.results}>
        {results.slice(0, limit).map((book) => {
          const index = placement(board, book);
          const onBoard = board.includes(book);
          const previous = board[index];
          const note = book.read
            ? '이미 읽음'
            : onBoard
              ? '판에 있는 책'
              : !room
                ? '교체할 칸 없음'
                : previous
                  ? '‘' + previous.title + '’ 대신 표시'
                  : '빈칸에 표시';
          return (
            <button
              key={book.id ?? 'manual:' + book.title}
              disabled={book.read || index < 0}
              onClick={() => choose(book)}
            >
              <span className={styles.thumb}>
                <BookFace tile={book} />
              </span>
              <span>
                <b>{book.title}</b>
                <small>
                  {index >= 0 ? index + 1 + '번 칸 · ' : ''}
                  {note}
                </small>
              </span>
              {book.read ? <Check size={16} /> : <Plus size={16} />}
            </button>
          );
        })}
        {!!choices.length && !results.length && <p>일치하는 책이 없어요.</p>}
        {results.length > limit && (
          <button className={styles.more} onClick={() => show(limit + 24)}>
            더 보기 ({limit}/{results.length})
          </button>
        )}
      </div>
      {custom && room && (
        <>
          <button className={styles.primary} onClick={() => choose(custom)}>
            ‘{custom.title}’ 직접 읽음 표시
          </button>
          <p>직접 입력한 제목은 공유 이미지에서 가려져요.</p>
        </>
      )}
    </div>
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
  fromLibrary,
  current,
  pool,
  board,
  close,
  apply,
}: {
  fromLibrary: boolean;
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
      {!!pool.length && (
        <label>
          {fromLibrary ? '내 서재에서 선택' : '읽고 싶어요에서 선택'}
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
      )}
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
  challenge,
  edition,
  owner,
  library,
  board,
  close,
}: {
  owner: string;
  library: Book[];
  board: Board;
  challenge: boolean;
  edition: number;
  close: () => void;
}) => {
  const tiles = shareTiles(board, library, owner);
  const hidden = tiles.filter((t) => t && !t.book).length;
  return (
    <Poster
      key={JSON.stringify(tiles)}
      tiles={tiles}
      edition={edition}
      hidden={hidden}
      challenge={challenge}
      close={close}
    />
  );
};

const Poster = ({
  challenge,
  edition,
  tiles,
  hidden,
  close,
}: {
  tiles: ReturnType<typeof shareTiles>;
  hidden: number;
  challenge: boolean;
  edition: number;
  close: () => void;
}) => {
  const [url, setUrl] = useState('');
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    import('./poster')
      .then(({ makePoster }) => makePoster(tiles, challenge, edition))
      .then((data) => {
        if (active) setUrl(data);
      })
      .catch(() => {
        if (active) setError(true);
      });
    return () => {
      active = false;
    };
  }, [tiles, challenge, edition]);
  return (
    <>
      <b>{tiles.every((t) => t?.read) ? '완성한 빙고판' : '공유 미리보기'}</b>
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
            download={
              'page0127-bingo-' +
              edition +
              (challenge && tiles.length === 64 && tiles.every((t) => t?.read)
                ? '-64'
                : '') +
              '.png'
            }
          >
            PNG 저장
          </a>
        )}
      </div>
    </>
  );
};

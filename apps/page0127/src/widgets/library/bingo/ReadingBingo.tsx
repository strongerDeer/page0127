'use client';

import {
  useEffect,
  useEffectEvent,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react';

import { useRouter } from 'next/navigation';

import * as Dialog from '@radix-ui/react-dialog';
import * as Popover from '@radix-ui/react-popover';
import { CoverImage } from '@repo/ui';
import {
  ArrowRight,
  BookOpenCheck,
  Check,
  ChevronDown,
  Download,
  Grid3X3,
  Pencil,
  Pin,
  Plus,
  Search,
  Shuffle,
  Trophy,
  X,
} from 'lucide-react';

import { type Book, toCoverSource } from '@/entities/book';

import { accountSession, type AccountState } from './account';
import {
  boardKey,
  startChallenge,
  syncCompletions,
  toggleAuto,
} from './autoFill';
import { BingoProgress } from './BingoProgress';
import {
  arrangeSelection,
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
  planFill,
  randomSelection,
  readingChoices,
  score,
  selectionFor,
  shareTiles,
  sizes,
  type Tile,
} from './board';
import { ChallengeResult } from './ChallengeResult';
import { firstEdition } from './edition';
import { bingoColors } from './progress';

import styles from './bingo.module.css';

type Panel = 'pick' | 'finder' | 'share' | number | null;

type Props = { year?: number; owner: string; books: Book[]; library: Book[] };

export const ReadingBingo = ({
  owner,
  books,
  library,
  year = firstEdition,
}: Props) => {
  const [{ game, status, edition, currentYear, nextYear, years }, show] =
    useState<AccountState>({
      game: null,
      status: 'loading',
      edition: Math.max(firstEdition, year),
      currentYear: Math.max(firstEdition, year),
      years: [],
    });
  const [open, setOpen] = useState(false);
  const [justSaved, setJustSaved] = useState(false);
  const [session] = useState(() => {
    let saving = false;
    return accountSession(
      owner,
      (state) => {
        setJustSaved(saving && state.status === 'saved');
        saving = state.status === 'saving';
        show(state);
      },
      year
    );
  });
  useEffect(() => {
    if (!justSaved) return;
    const timer = setTimeout(() => setJustSaved(false), 1600);
    return () => clearTimeout(timer);
  }, [justSaved]);

  const [panel, setPanel] = useState<Panel>(null);
  const dialog = useRef<HTMLDivElement>(null);
  const previousPanel = useRef<Panel>(null);
  const requestedYear = useRef<number | undefined>(undefined);
  useEffect(() => {
    const box = dialog.current;
    const previous = previousPanel.current;
    previousPanel.current = panel;
    if (!box) return;
    box.scrollTop = 0;
    if (panel !== null) {
      (box.querySelector<HTMLElement>('[data-panel-start]') ?? box).focus();
    } else if (previous !== null) {
      (
        box.querySelector<HTMLElement>(`[data-opens="${previous}"]`) ?? box
      ).focus();
    }
  }, [panel]);
  const pool = candidates(books, owner);
  const preview = edition === nextYear;
  const choices = [
    ...(currentYear >= firstEdition ? [currentYear] : []),
    ...(nextYear ? [nextYear] : []),
    ...years,
  ];
  const canChooseYear =
    choices.length > 1 && status !== 'demo' && panel === null;
  function openYear(target?: number, reload = false) {
    requestedYear.current = target;
    setPanel(null);
    return session.open(pool, library, reload, target);
  }
  return (
    <Dialog.Root
      onOpenChange={(show) => {
        setOpen(show);
        if (!show) {
          previousPanel.current = null;
          setPanel(null);
        }
        if (show) void openYear();
      }}
    >
      {!open && game && status === 'saved' && (
        <RefreshShelfBadges game={game} />
      )}
      <Dialog.Trigger className='mb-4 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-line bg-card text-sm font-semibold text-text-strong'>
        <Grid3X3 size={17} /> 독서 빙고
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className={styles.overlay} />
        <Dialog.Content
          className={styles.paper}
          ref={dialog}
          onEscapeKeyDown={(event) => {
            if (panel !== null) {
              event.preventDefault();
              setPanel(null);
            }
          }}
          aria-describedby={undefined}
          data-clarity-mask='true'
        >
          <header className={styles.boardHeader}>
            <div>
              <div className={styles.brand}>
                <strong>page0127.</strong>
                <span className={styles.saved} role='status'>
                  {status === 'archive'
                    ? '지난 판 · 보기 전용'
                    : status === 'saving'
                      ? '저장 중…'
                      : justSaved
                        ? '저장됨'
                        : preview
                          ? '내년 판 미리 만들기'
                          : null}
                </span>
              </div>
              <div className={styles.titleRow}>
                {canChooseYear ? (
                  <label className={styles.year}>
                    <span aria-hidden='true'>
                      {edition}
                      <ChevronDown size={16} />
                    </span>
                    <select
                      aria-label='빙고 연도'
                      value={edition}
                      disabled={status !== 'saved' && status !== 'archive'}
                      onChange={(e) => openYear(Number(e.target.value))}
                    >
                      {choices.map((y) => (
                        <option key={y} value={y}>
                          {y}년
                          {y === nextYear
                            ? ' · 내년 판 미리 만들기'
                            : y === currentYear
                              ? ' · 올해'
                              : ' · 지난 판'}
                        </option>
                      ))}
                    </select>
                  </label>
                ) : null}
                <Dialog.Title aria-label={edition + ' 독서 빙고'}>
                  {canChooseYear ? '' : edition + ' '}
                  독서 빙고
                </Dialog.Title>
              </div>
            </div>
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
                  game ? session.retry() : openYear(requestedYear.current)
                }
              >
                다시 시도
              </button>
            </div>
          )}
          {status === 'conflict' && (
            <div role='alert'>
              <p>
                {edition < currentYear
                  ? edition + '년 빙고가 마감됐어요.'
                  : '다른 기기에서 판이 바뀌어 저장을 멈췄어요.'}{' '}
                다시 불러오면 이 화면의 미저장 변경은 사라져요.
              </p>
              <button
                onClick={() =>
                  openYear(edition < currentYear ? undefined : edition, true)
                }
              >
                {edition < currentYear
                  ? currentYear + '년 판 열기'
                  : '계정에 저장된 판 불러오기'}
              </button>
            </div>
          )}
          {game && (
            <Play
              key={edition}
              edition={edition}
              preview={preview}
              panel={panel}
              changePanel={setPanel}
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
  preview,
  panel,
  changePanel,
  game,
  status,
  save,
  pool,
  owner,
  library,
}: {
  game: Game;
  edition: number;
  preview: boolean;
  panel: Panel;
  changePanel: (panel: Panel) => void;
  status: AccountState['status'];
  save: (game: Game) => void;
  pool: Tile[];
  owner: string;
  library: Book[];
}) => {
  const autoDescription = useId();
  const fromLibrary = !pool.length;
  const fallbackPool = useMemo(
    () => (fromLibrary ? readingChoices([], library, owner) : []),
    [fromLibrary, library, owner]
  );
  const [edit, setEdit] = useState(false);
  const selected = typeof panel === 'number' ? panel : null;
  const [hint, setHint] = useState<'new' | 'visible' | 'seen'>('new');
  function firstCheck() {
    setHint(hint === 'new' ? 'visible' : 'seen');
  }
  useEffect(() => {
    if (hint !== 'visible') return;
    const timer = setTimeout(() => setHint('seen'), 4200);
    return () => clearTimeout(timer);
  }, [hint]);
  const [last, setLast] = useState<{
    previous: Board;
    message: string;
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
  const tracking =
    !preview && !archived && status !== 'conflict' && !!game.auto;
  const queue = game.auto?.queues[boardKey(game)];
  const preparing = challenge && !!game.challengeDraft && !archived;
  const enabled = preparing
    ? game.challengeDraft === 'auto'
    : queue !== undefined;
  const eligible = preview ? [] : library;
  const startFocus = useRef<HTMLButtonElement>(null);
  const [started, setStarted] = useState(false);
  useEffect(() => {
    if (!started) return;
    startFocus.current?.focus({ preventScroll: true });
    const timer = setTimeout(() => setStarted(false), 3000);
    return () => clearTimeout(timer);
  }, [started]);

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
    if (!tracking || edit || panel !== null) return;
    const frame = requestAnimationFrame(() => applyUpdates());
    return () => cancelAnimationFrame(frame);
  }, [tracking, library, edit, panel]);

  function switchMode(mode: 'free' | 'challenge') {
    if ((mode === 'challenge') === challenge) return;
    setEdit(false);
    setLast(null);
    setStarted(false);
    save(
      game.challenge
        ? { ...game, mode }
        : { ...game, mode, challenge: draw(3, pool), challengeDraft: 'auto' }
    );
  }
  const { wins, read } = score(board);
  const winning = new Set(wins.flat());
  const reached = wins.length >= size;
  const canAdvance = reached && !final && !edit && !archived;
  function selectSize(n: number) {
    setLast(null);
    setEdit(false);
    if (boards[n]) return save({ ...game, size: n });
    if (archived) return;
    const current = syncCompletions(game, eligible, owner, edition);
    const next =
      n === size + 1 && reached
        ? expandStage(current.boards[size], pool)
        : draw(n, pool);
    save(
      toggleAuto(
        { ...current, size: n, boards: { ...current.boards, [n]: next } },
        eligible,
        owner,
        edition
      )
    );
  }
  function update(next: Board) {
    setLast(null);
    const updated = challenge
      ? { ...game, challenge: next }
      : { ...game, boards: { ...boards, [size]: next } };
    save(
      !preview && next.length > board.length
        ? syncCompletions(updated, library, owner, edition)
        : updated
    );
  }
  function boardHint() {
    if (archived)
      return empty
        ? '이 판에 저장된 책이 없어요.'
        : '지난 판은 이미지로 저장할 수 있어요.';
    if (edit)
      return empty
        ? '빈칸을 눌러 책을 추가하세요.'
        : '책을 눌러 교체하거나 고정하세요.';
    if (preparing)
      return empty
        ? '빈칸으로 시작해도 괜찮아요.'
        : '시작한 뒤에도 책을 바꿀 수 있어요.';
    if (hint === 'visible')
      return '빙고에만 표시돼요. 서재의 완독 기록은 바뀌지 않아요.';
    if (started)
      return preview && enabled
        ? edition + '년 1월부터 새 완독이 반영돼요.'
        : '도전을 시작했어요. 읽은 책을 표시해 보세요.';
    if (queue?.length) return queue.length + '권 대기 · 자리가 나면 채워요.';
    if (canAdvance && !complete)
      return !challenge && boards[size + 1]
        ? '다음 크기에 저장해 둔 판이 있어요.'
        : '이 판을 계속 채우거나 다음 크기로 넘어가세요.';
    if (empty) return '빈칸을 누르거나 읽은 책을 찾아보세요.';
    if (board.includes(null)) return '빈칸을 누르면 책을 추가할 수 있어요.';
    return '읽은 책 표지를 눌러보세요.';
  }
  if (panel === 'finder')
    return (
      <Finder
        board={board}
        owner={owner}
        library={library}
        close={() => changePanel(null)}
        choose={(book) => {
          const next = markBook(board, book);
          if (next === board) return;
          firstCheck();
          update(next);
          setLast({
            previous: board,
            message:
              placement(board, book) + 1 + '번 칸 · ' + book.title + ' 읽음',
          });
          changePanel(null);
        }}
      />
    );
  if (panel === 'share')
    return (
      <Preview
        edition={edition}
        owner={owner}
        library={library}
        board={board}
        challenge={challenge}
        close={() => changePanel(null)}
      />
    );
  const choices = fromLibrary ? fallbackPool : pool;
  const selection = selectionFor(board, choices);
  const { selected: movable, capacity } = selection;
  function arrange(tiles: Tile[]) {
    const next = arrangeSelection(board, tiles);
    update(next);
    const spaces = next.filter((t) => !t).length;
    setLast({
      previous: board,
      message: spaces
        ? '빈칸 ' + spaces + '개 · 눌러서 책을 추가하세요.'
        : '책을 섞었어요. 읽음·고정은 유지돼요.',
    });
    changePanel(null);
  }
  if (panel === 'pick')
    return (
      <MultiPicker
        selection={selection}
        board={board}
        wishlist={pool}
        source={fromLibrary ? '내 서재' : '읽고 싶어요'}
        close={() => changePanel(null)}
        apply={arrange}
      />
    );
  if (selected !== null)
    return (
      <Editor
        current={board[selected]}
        fromLibrary={fromLibrary}
        pool={choices}
        board={board}
        close={() => changePanel(null)}
        apply={(tile) => {
          update(board.map((t, i) => (i === selected ? tile : t)));
          changePanel(null);
          if (!tile && board.every((t, i) => i === selected || !t))
            setEdit(false);
        }}
      />
    );
  const canPick = capacity > 0 && selection.options.length > 0;
  const advanceButton = canAdvance && (
    <button
      className={styles.primary}
      disabled={status !== 'saved' && status !== 'demo'}
      onClick={() => {
        if (challenge) update(expandStage(board, pool));
        else selectSize(size + 1);
        startFocus.current?.focus({ preventScroll: true });
      }}
    >
      {size + 1}×{size + 1}
      {!challenge && boards[size + 1] ? ' 이어하기' : '로 확장'}
      {complete && <ArrowRight size={15} aria-hidden />}
    </button>
  );
  const shareButton = !empty && (
    <button
      className={canAdvance ? styles.saveStage : styles.primary}
      data-opens='share'
      onClick={() => changePanel('share')}
    >
      <Download size={17} />
      이미지 저장
    </button>
  );
  const selector = challenge ? (
    <Popover.Root>
      <Popover.Trigger
        className={styles.level}
        aria-label={stage + '단계 · 단계별 목표 보기'}
      >
        {stage}단계 <ChevronDown size={15} aria-hidden />
      </Popover.Trigger>
      <Popover.Content
        className={styles.goals}
        aria-label='단계별 목표'
        align='start'
        sideOffset={4}
      >
        <b>단계별 빙고 목표</b>
        <ol>
          {sizes.map((n, i) => (
            <li key={n} aria-current={size === n ? 'step' : undefined}>
              <span>{i + 1}단계</span>
              <span>
                {n}×{n}
              </span>
              <span>{n}빙고</span>
              <span>
                {n < size || (n === size && reached)
                  ? '통과'
                  : n === size
                    ? preparing
                      ? '준비'
                      : '현재'
                    : n === size + 1 && reached
                      ? '열림'
                      : '잠김'}
              </span>
            </li>
          ))}
        </ol>
        <p>
          목표를 달성하면 서재 배지를 받아요. 8×8에서 8빙고를 만들면 도전이
          끝나요.
        </p>
      </Popover.Content>
    </Popover.Root>
  ) : (
    <label className={styles.level}>
      <span aria-hidden>
        {size}×{size} <ChevronDown size={15} />
      </span>
      <select
        aria-label='빙고판 크기'
        value={size}
        onChange={(e) => selectSize(Number(e.target.value))}
      >
        {sizes.map((n) => (
          <option key={n} value={n} disabled={archived && !boards[n]}>
            {n}×{n} · 목표 {n}빙고 · {n * n}권
            {boards[n] ? '' : archived ? ' · 기록 없음' : ' · 새 판'}
          </option>
        ))}
      </select>
    </label>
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
      {preparing ? (
        <div className={styles.prepare}>
          {selector}
          <span>목표 {size}빙고</span>
          <b>도전 준비 중</b>
        </div>
      ) : reached ? (
        <ChallengeResult
          read={read}
          challenge={challenge}
          selector={selector}
          size={size}
          status={status}
          wins={wins.length}
        />
      ) : (
        <BingoProgress
          selector={selector}
          size={size}
          read={read}
          wins={wins.length}
          challenge={challenge}
        />
      )}
      <div
        className={styles.grid}
        data-started={read > 0}
        style={{ gridTemplateColumns: 'repeat(' + size + ',minmax(0,1fr))' }}
      >
        {board.map((tile, i) => {
          const lastCell = read === board.length - 1 && !tile?.read;
          return (
            <button
              key={i}
              ref={i === 0 ? startFocus : undefined}
              disabled={archived}
              className={styles.cell}
              data-opens={i}
              data-win={winning.has(i)}
              data-read={!!tile?.read}
              data-last={lastCell}
              style={
                winning.has(i)
                  ? { backgroundColor: bingoColors.blue }
                  : lastCell
                    ? {
                        backgroundColor: bingoColors.last,
                        boxShadow: 'inset 0 0 0 2px ' + bingoColors.mint,
                      }
                    : undefined
              }
              aria-label={
                i +
                1 +
                '번 ' +
                (tile
                  ? tile.title +
                    (tile.pinned ? ' 고정됨' : '') +
                    (edit || preparing ? ' 편집' : ' 읽음') +
                    (winning.has(i) ? ' 빙고 완성' : '')
                  : archived
                    ? '빈칸'
                    : '책 추가')
              }
              aria-pressed={tile && !edit && !preparing ? tile.read : undefined}
              onClick={() => {
                if (!tile || edit || preparing) changePanel(i);
                else {
                  if (!tile.read) firstCheck();
                  update(
                    board.map((t, j) =>
                      j === i ? { ...tile, read: !tile.read } : t
                    )
                  );
                }
              }}
            >
              {tile ? (
                <>
                  <BookFace tile={tile} />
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
          );
        })}
      </div>
      {last && (
        <div role='status' className={styles.notice}>
          <span>{last.message}</span>
          <button onClick={() => update(last.previous)}>되돌리기</button>
        </div>
      )}
      {complete && advanceButton}
      {(!last || hint === 'visible') &&
        (!complete || edit || hint === 'visible' || archived) && (
          <p
            className={styles.hint}
            role='status'
            data-compact={
              !archived &&
              !edit &&
              (!started || wins.length > 0) &&
              !preparing &&
              hint !== 'visible' &&
              !queue?.length &&
              !board.includes(null)
            }
          >
            {boardHint()}
          </p>
        )}
      {!archived && (
        <div className={styles.actions} data-tools>
          {canPick && (
            <button
              className={styles.shuffle}
              data-opens='pick'
              onClick={() => changePanel('pick')}
            >
              <BookOpenCheck size={16} />책 고르기
            </button>
          )}
          {movable.length > 1 && (
            <button onClick={() => arrange(movable)}>
              <Shuffle size={16} />
              다시 섞기
            </button>
          )}
          <button
            aria-pressed={edit}
            onClick={() => {
              setLast(null);
              setEdit(!edit);
            }}
          >
            {edit ? <Check size={16} /> : <Pencil size={16} />}
            {edit ? '편집 완료' : '판 편집'}
          </button>
          {complete && !edit && shareButton}
        </div>
      )}
      {preparing && !edit && (
        <button
          className={styles.primary}
          disabled={status !== 'saved' && status !== 'demo'}
          onClick={() => {
            setLast(null);
            setStarted(true);
            save(startChallenge(game, eligible, owner, edition));
          }}
        >
          <Trophy size={17} aria-hidden /> 도전 시작하기
        </button>
      )}
      {!archived && edit && (
        <>
          <button
            role='switch'
            aria-checked={enabled}
            aria-label='새 완독 자동 채우기'
            aria-describedby={autoDescription}
            className={styles.autoFill}
            onClick={() => {
              setLast(null);
              save(
                toggleAuto(
                  syncCompletions(game, eligible, owner, edition),
                  eligible,
                  owner,
                  edition
                )
              );
            }}
          >
            <span>새 완독 자동 채우기</span>
            <span aria-hidden='true' />
          </button>
          <p id={autoDescription} className={styles.autoHelp}>
            {preview ? edition + '년 1월부터 ' : preparing ? '시작 후 ' : ''}새
            완독은 빈칸부터 채워요. 꽉 차면 고정하지 않은 미완독 책을 교체해요.
            {!!queue?.length && ' ' + queue.length + '권 대기 중'}
          </p>
        </>
      )}
      {!archived && !preparing && !edit && !complete && (
        <div className={styles.actions} data-tools data-advance={canAdvance}>
          <button data-opens='finder' onClick={() => changePanel('finder')}>
            <Search size={16} />
            읽은 책 찾기
          </button>
          {shareButton}
          {advanceButton}
        </div>
      )}
      {archived && shareButton}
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
        data-panel-start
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

const BookFace = ({ tile, lazy = false }: { tile: Tile; lazy?: boolean }) => {
  return (
    <span className={styles.book}>
      <CoverImage
        {...toCoverSource(tile)}
        small
        alt=''
        width={150}
        height={220}
        loading={lazy ? 'lazy' : 'eager'}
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

const choiceKey = (tile: Tile) => tile.id ?? 'manual:' + normalized(tile.title);

type PickMode =
  | {
      multiple: true;
      keys: Set<string>;
      full: boolean;
      toggle: (key: string) => void;
    }
  | { multiple: false; id: string | null; select: (id: string) => void };

const BookOptions = ({
  options,
  source,
  query,
  search,
  mode,
}: {
  options: Tile[];
  source: string;
  query: string;
  search: (value: string) => void;
  mode: PickMode;
}) => {
  const group = useId();
  const filter = normalized(query);
  const matches = options.filter((t) => normalized(t.title).includes(filter));
  return (
    <>
      {options.length > 6 && (
        <input
          type='search'
          aria-label={source + '에서 책 제목 검색'}
          placeholder={source + ' 검색 · ' + options.length + '권'}
          autoComplete='off'
          value={query}
          onChange={(e) => search(e.target.value)}
        />
      )}
      <div
        key={filter}
        className={styles.picker}
        role={mode.multiple ? 'group' : 'radiogroup'}
        aria-label={source + '에서 선택'}
      >
        {matches.map((tile) => {
          const key = choiceKey(tile);
          const checked = mode.multiple ? mode.keys.has(key) : mode.id === key;
          return (
            <label key={key}>
              <input
                type={mode.multiple ? 'checkbox' : 'radio'}
                name={group}
                value={key}
                checked={checked}
                disabled={mode.multiple && mode.full && !checked}
                onChange={() =>
                  mode.multiple ? mode.toggle(key) : mode.select(key)
                }
              />
              <span className={styles.coverSlot} aria-hidden='true'>
                <BookFace tile={tile} lazy />
              </span>
              <span className={styles.choiceTitle}>{tile.title}</span>
              {checked && (
                <Check className={styles.picked} size={20} aria-hidden='true' />
              )}
            </label>
          );
        })}
        {!matches.length && <p role='status'>일치하는 책이 없어요.</p>}
      </div>
    </>
  );
};

const MultiPicker = ({
  selection,
  board,
  wishlist,
  source,
  close,
  apply,
}: {
  selection: ReturnType<typeof selectionFor>;
  board: Board;
  wishlist: Tile[];
  source: string;
  close: () => void;
  apply: (tiles: Tile[]) => void;
}) => {
  const { selected, options, capacity } = selection;
  const [keys, setKeys] = useState(() => new Set(selected.map(choiceKey)));
  const [query, setQuery] = useState('');
  const chosen = options.filter((t) => keys.has(choiceKey(t)));
  const locked = board.length - capacity;
  const left = capacity - chosen.length;
  const [fill, setFill] = useState(false);
  const plan = planFill(board, wishlist, chosen);
  const extra = fill ? plan.count : 0;
  const total = chosen.length + extra;
  const blanks = left - extra;
  function toggle(key: string) {
    const next = new Set(keys);
    if (next.has(key)) next.delete(key);
    else if (left > 0) next.add(key);
    setKeys(next);
  }
  return (
    <div className={styles.editor}>
      <div className={styles.pickHead}>
        <b data-panel-start tabIndex={-1}>
          책 고르기
        </b>
        <button disabled={!chosen.length} onClick={() => setKeys(new Set())}>
          선택 해제
        </button>
        <button
          onClick={() => {
            setQuery('');
            setKeys(new Set(randomSelection(options, capacity).map(choiceKey)));
          }}
        >
          <Shuffle size={14} />
          랜덤 뽑기
        </button>
      </div>
      <div className={styles.pickCount} role='status'>
        <b>
          {chosen.length}/{capacity}권 선택
        </b>
        <span>
          {locked > 0 && '읽음·고정 ' + locked + '권 유지 · '}
          {extra > 0 && '랜덤 ' + extra + '권'}
          {extra > 0 && blanks > 0 && ' · '}
          {blanks > 0 ? '빈칸 ' + blanks + '개' : !extra && '선택 완료'}
        </span>
      </div>
      <BookOptions
        options={options}
        source={source}
        query={query}
        search={setQuery}
        mode={{ multiple: true, keys, full: left === 0, toggle }}
      />
      {plan.count > 0 ? (
        <label className={styles.fill}>
          <input
            type='checkbox'
            checked={fill}
            onChange={(e) => setFill(e.target.checked)}
          />
          남은 칸 랜덤으로 채우기
          <span aria-hidden='true'>+{plan.count}권</span>
        </label>
      ) : (
        <p>
          {left === 0
            ? '다른 책을 고르려면 선택한 책을 먼저 눌러 빼세요.'
            : '더 뽑을 책이 없어요. 빈칸은 나중에 채울 수 있어요.'}
        </p>
      )}
      <div className={styles.actions}>
        <button onClick={close}>취소</button>
        <button
          className={styles.primary}
          disabled={!total}
          onClick={() => apply(extra ? plan.draw() : chosen)}
        >
          <Shuffle size={16} />
          {total}권 랜덤 배치
        </button>
      </div>
    </div>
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
  const options = available(pool, board);
  const [direct, setDirect] = useState(!options.length);
  const [title, setTitle] = useState('');
  const [query, setQuery] = useState('');
  const [id, setId] = useState<string | null>(null);
  const manual = direct || !options.length;
  const custom = manual && title.trim() ? manualTile(title) : null;
  const duplicate = custom && !available([custom], board).length;
  const next = manual ? custom : options.find((t) => choiceKey(t) === id);
  const source = fromLibrary ? '내 서재' : '읽고 싶어요';
  return (
    <div className={styles.editor}>
      {current ? (
        <div className={styles.current}>
          <span className={styles.thumb} aria-hidden='true'>
            <BookFace tile={current} />
          </span>
          <div>
            <small>현재 책</small>
            <b data-panel-start tabIndex={-1}>
              {current.title}
            </b>
          </div>
          <button
            onClick={() => apply({ ...current, pinned: !current.pinned })}
          >
            <Pin size={15} />
            {current.pinned ? '고정 해제' : '이 자리에 고정'}
          </button>
        </div>
      ) : (
        <b data-panel-start tabIndex={-1}>
          빈칸에 책 추가
        </b>
      )}
      {!!options.length && (
        <div className={styles.modes} role='group' aria-label='책 선택 방법'>
          <button aria-pressed={!manual} onClick={() => setDirect(false)}>
            {source}
          </button>
          <button aria-pressed={manual} onClick={() => setDirect(true)}>
            <Plus size={15} /> 직접 추가
          </button>
        </div>
      )}
      {manual ? (
        <>
          {!options.length && !!pool.length && (
            <p>{source}에서 더 고를 책이 없어요.</p>
          )}
          <label>
            {options.length ? '책 제목' : '직접 추가'}
            <input
              placeholder='책 제목 입력'
              autoComplete='off'
              maxLength={80}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </label>
          {duplicate ? (
            <p role='alert'>이미 판에 있는 책이에요.</p>
          ) : (
            <p>직접 추가한 책은 자동으로 고정되고 공유할 때 가려져요.</p>
          )}
        </>
      ) : (
        <BookOptions
          options={options}
          source={source}
          query={query}
          search={(value) => {
            setQuery(value);
            setId(null);
          }}
          mode={{ multiple: false, id, select: setId }}
        />
      )}
      {current?.read && <p>교체하거나 비우면 이 칸의 읽음 표시가 사라져요.</p>}
      <div className={styles.actions}>
        {current && <button onClick={() => apply(null)}>이 칸 비우기</button>}
        <button onClick={close}>취소</button>
        <button
          className={styles.primary}
          disabled={!next || !!duplicate}
          onClick={() => next && apply(next)}
        >
          {current ? '교체하기' : '추가하기'}
        </button>
      </div>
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
      <b data-panel-start tabIndex={-1}>
        {tiles.every((t) => t?.read) ? '완성한 빙고판' : '공유 미리보기'}
      </b>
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

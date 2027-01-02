'use client';

import {
  type Ref,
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
import {
  CoverImage,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@repo/ui';
import {
  ArrowRight,
  Check,
  ChevronDown,
  Download,
  Grid3X3,
  History,
  Pencil,
  Pin,
  Plus,
  RotateCcw,
  Shuffle,
  Trophy,
  Undo2,
  X,
} from 'lucide-react';

import { toKstDateKey } from '@/shared/lib/date';

import { type Book, toCoverSource } from '@/entities/book';

import { accountSession, type AccountState, type BingoRecord } from './account';
import {
  boardKey,
  completionLabel,
  nextMission,
  playingKeys,
  restartBoard,
  showBoard,
  startMission,
  syncCompletions,
  verifyMarks,
} from './autoFill';
import { BingoEntry } from './BingoEntry';
import { BingoProgress } from './BingoProgress';
import {
  available,
  type Board,
  candidates,
  type Cover,
  draw,
  type Game,
  manualTile,
  normalized,
  score,
  shareableCatalogIsbns,
  shareTiles,
  sizes,
  type Tile,
} from './board';
import { BoardFeedback } from './BoardFeedback';
import { ChallengeCellEditor } from './ChallengeCellEditor';
import { ChallengeResult } from './ChallengeResult';
import { bingoColors } from './progress';
import { loadShareCatalog } from './shareCatalog';

import styles from './bingo.module.css';

type Panel = 'share' | 'restart' | 'history' | number | null;

type Props = {
  owner: string;
  books: Book[];
  library: Book[];
  summary?: boolean;
  triggerRef?: Ref<HTMLButtonElement>;
};

// 2026-12-24 HJ: one board at a time, no calendar year. A board counts the
// completions from the day it starts. Finished boards go to "완료한 빙고".
export const ReadingBingo = ({
  owner,
  books,
  library,
  summary = false,
  triggerRef,
}: Props) => {
  const [{ game, status, history }, show] = useState<AccountState>({
    game: null,
    status: 'loading',
    history: [],
  });
  const [open, setOpen] = useState(false);
  const [visited, setVisited] = useState(false);
  const [justSaved, setJustSaved] = useState(false);
  // undefined는 첫 조회 전, null은 시작한 판이 없는 계정이다.
  const [lastBoard, setLastBoard] = useState<Game | null>();
  const [session] = useState(() => {
    let saving = false;
    return accountSession(owner, (state) => {
      setJustSaved(saving && state.status === 'saved');
      saving = state.status === 'saving';
      if (state.status !== 'loading' && state.status !== 'failed')
        setLastBoard(state.game);
      show(state);
    });
  });
  useEffect(() => {
    if (!justSaved) return;
    const timer = setTimeout(() => setJustSaved(false), 1600);
    return () => clearTimeout(timer);
  }, [justSaved]);

  const [panel, setPanel] = useState<Panel>(null);
  const dialog = useRef<HTMLDivElement>(null);
  const previousPanel = useRef<Panel>(null);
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
  const pool = useMemo(() => candidates(books, owner), [books, owner]);
  // 탭 전환으로 책 배열만 새로 도착하면 이미 받은 판에 완독 기록만 다시 맞춘다.
  // 계정 판은 첫 진입, 다른 창에서 복귀, 직접 열 때 다시 확인한다.
  const preview = useEffectEvent(() => {
    if (!open) void session.open(pool, library, false, true);
  });
  useEffect(() => {
    if (!summary) return;
    preview();
    const resume = () => {
      if (document.visibilityState === 'visible') preview();
    };
    document.addEventListener('visibilitychange', resume);
    return () => document.removeEventListener('visibilitychange', resume);
  }, [summary, owner]);
  const previewGame = useMemo(() => {
    if (!summary || !lastBoard) return null;
    return syncCompletions(
      verifyMarks(lastBoard, library, owner),
      library,
      owner
    );
  }, [summary, lastBoard, library, owner]);

  function load(reload = false) {
    setPanel(null);
    return session.open(pool, library, reload);
  }
  return (
    <Dialog.Root
      onOpenChange={(show) => {
        setOpen(show);
        if (!show) {
          previousPanel.current = null;
          setPanel(null);
        }
        if (show) {
          setVisited(true);
          void load();
        }
      }}
    >
      {visited && !open && (
        <RefreshShelfBadges game={status === 'saved' ? game : null} />
      )}
      {summary ? (
        <Dialog.Trigger
          ref={triggerRef}
          disabled={status === 'loading'}
          aria-busy={status === 'loading'}
          className='flex min-h-16 items-center gap-3 rounded-xl border border-line-soft bg-card px-3 py-2.5 text-text-strong hover:border-primary md:min-w-80'
        >
          <BingoEntry
            loading={status === 'loading' && lastBoard === undefined}
            game={previewGame}
            failed={status === 'failed'}
          />
        </Dialog.Trigger>
      ) : (
        <Dialog.Trigger className='mb-4 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-line bg-card text-sm font-semibold text-text-strong'>
          <Grid3X3 size={17} /> 독서 빙고
        </Dialog.Trigger>
      )}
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
                  {status === 'saving'
                    ? '저장 중…'
                    : justSaved
                      ? '저장됨'
                      : null}
                </span>
              </div>
              <div className={styles.titleRow}>
                <Dialog.Title>독서 빙고</Dialog.Title>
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
              <button onClick={() => (game ? session.retry() : load())}>
                다시 시도
              </button>
            </div>
          )}
          {status === 'conflict' && (
            <div role='alert'>
              <p>
                빙고판이나 완독 기록이 달라져 저장을 멈췄어요. 다시 불러오면 이
                화면의 미저장 변경은 사라져요.
              </p>
              <button onClick={() => load(true)}>
                계정에 저장된 판 불러오기
              </button>
            </div>
          )}
          {game && (
            <Play
              history={history}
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

// 닫은 뒤 한 번만 갱신한다. 요약을 다시 읽는 동안에도 이 컴포넌트를
// 유지해야 loading → saved 전환 때마다 router.refresh()가 반복되지 않는다.
const RefreshShelfBadges = ({ game }: { game: Game | null }) => {
  const router = useRouter();
  const refreshed = useRef(false);
  useEffect(() => {
    if (refreshed.current || !game) return;
    refreshed.current = true;
    const boards = Object.values(game.boards);
    if (game.challenge) boards.push(game.challenge);
    if (
      (game.challenge?.length ?? 0) > 9 ||
      boards.some((board) => score(board).wins.length > 0)
    ) {
      router.refresh();
    }
  }, [game, router]);
  return null;
};

const Play = ({
  history,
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
  history: BingoRecord[];
  panel: Panel;
  changePanel: (panel: Panel) => void;
  status: AccountState['status'];
  save: (game: Game) => void;
  pool: Tile[];
  owner: string;
  library: Book[];
}) => {
  const selected = typeof panel === 'number' ? panel : null;
  const { boards } = game;
  const challenge = game.mode === 'challenge';
  const board =
    challenge && game.challenge ? game.challenge : boards[game.size];
  const size = Math.sqrt(board.length);
  const stage = sizes.indexOf(size) + 1;
  const final = stage === sizes.length;
  const empty = !board.some(Boolean);
  const router = useRouter();
  const tracking = status !== 'conflict' && !!game.auto;
  const queue = game.auto?.queues[boardKey(game)];
  const preparing = !queue;
  const activeKey = playingKeys(game)[0];
  const otherBoard =
    activeKey && activeKey !== boardKey(game) ? activeKey : null;
  const challengeLocked = challenge && !preparing;
  const { wins, read } = score(board);
  const winning = new Set(wins.flat());
  const reached = !preparing && wins.length >= size;
  const [editing, setEditing] = useState(false);
  const canEditChallenge = challenge && preparing;
  const editMode = editing && canEditChallenge;
  const canAdvance = reached && !final && !otherBoard;
  const ready = status === 'saved' || status === 'demo';
  const mission = game.missions?.[boardKey(game)];
  const result = reached ? completionLabel(mission) : '';
  const startFocus = useRef<HTMLButtonElement>(null);
  const grid = useRef<HTMLDivElement>(null);
  // One-step undo for 다시 섞기. Any other edit or a board switch drops it.
  // A completion that lands after the shuffle also drops it, so undo never
  // takes a read mark away.
  const [undo, setUndo] = useState<{
    key: string;
    read: number;
    board: Board;
  } | null>(null);
  const undoBoard =
    undo && undo.key === boardKey(game) + ':' + size && undo.read === read
      ? undo.board
      : null;
  const shufflable =
    !challengeLocked &&
    !reached &&
    pool.length > 0 &&
    board.some((t) => !t?.pinned && !t?.read) &&
    available(
      pool,
      board.filter((t) => t?.pinned || t?.read)
    ).length > 0;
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
    const next = syncCompletions(game, library, owner);
    if (next !== game) {
      save(next);
    }
  });
  useEffect(() => {
    if (!tracking || panel !== null) return;
    const frame = requestAnimationFrame(() => applyUpdates());
    return () => cancelAnimationFrame(frame);
  }, [tracking, library, panel]);

  function switchMode(mode: 'free' | 'challenge') {
    if ((mode === 'challenge') === challenge) return;
    setEditing(false);
    save(
      mode === 'free' || game.challenge
        ? { ...game, mode }
        : { ...game, mode, challenge: draw(3, pool) }
    );
  }
  function selectSize(n: number) {
    if (boards[n]) save({ ...game, size: n });
    else
      save(
        reached && n === size + 1
          ? nextMission(game, pool)
          : { ...game, size: n, boards: { ...boards, [n]: draw(n, pool) } }
      );
  }
  function update(next: Board) {
    if (challengeLocked || (challenge && !ready)) return;
    setUndo(null);
    const edited = challenge
      ? { ...game, challenge: next }
      : { ...game, boards: { ...boards, [size]: next } };
    save(tracking ? syncCompletions(edited, library, owner) : edited);
  }
  // Pinned and read tiles stay where they are; only the rest is redrawn.
  function reshuffle() {
    if (!shufflable || !ready) return;
    const previous = board;
    update(draw(size, pool, board));
    setUndo({ key: boardKey(game) + ':' + size, read, board: previous });
  }
  if (panel === 'share')
    return (
      <Preview
        result={result}
        stamp={mission?.finishedOn}
        owner={owner}
        library={library}
        board={board}
        challenge={challenge}
        close={() => changePanel(null)}
      />
    );
  if (panel === 'restart')
    return (
      <Restart
        reached={reached}
        close={() => changePanel(null)}
        confirm={() => {
          setUndo(null);
          save(restartBoard(game, pool));
          changePanel(null);
        }}
      />
    );
  if (panel === 'history')
    return (
      <Records
        history={history}
        owner={owner}
        library={library}
        close={() => changePanel(null)}
      />
    );
  if (selected !== null && editMode && !board[selected]?.read) {
    return (
      <ChallengeCellEditor
        board={board}
        index={selected}
        library={library}
        owner={owner}
        onCancel={() => changePanel(null)}
        onSave={(next) => {
          if (!canEditChallenge || !ready || next === board) return;
          setUndo(null);
          save({ ...game, challenge: next });
          changePanel(null);
        }}
      />
    );
  }
  if (!challengeLocked && selected !== null && !board[selected]) {
    return (
      <AddBook
        pool={pool}
        board={board}
        close={() => changePanel(null)}
        apply={(tile) => {
          update(board.map((t, i) => (i === selected ? tile : t)));
          changePanel(null);
        }}
      />
    );
  }
  const hint = preparing
    ? empty
      ? '빈칸에 책을 더하거나 빈 판으로 시작할 수 있어요.'
      : '표지를 누르면 그 자리에 고정돼요.'
    : result ||
      (reached
        ? '빙고 완료!'
        : queue?.length
          ? challengeLocked
            ? '지금은 넣을 자리가 없는 완독 기록이 있어요.'
            : '기다리는 완독이 있어요. 핀을 풀면 채워져요.'
          : '서재에 완독을 기록하면 자동으로 채워져요.');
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
    <Select
      value={size.toString()}
      onValueChange={(value) => selectSize(Number(value))}
    >
      <SelectTrigger
        aria-label='빙고판 크기'
        size='sm'
        className='bg-card tabular-nums'
      >
        <SelectValue>
          {size}×{size}
        </SelectValue>
      </SelectTrigger>
      <SelectContent align='start' className='z-[102]'>
        {sizes.map((n) => (
          <SelectItem key={n} value={n.toString()}>
            {n}×{n} · 목표 {n}빙고 · {n * n}권{boards[n] ? '' : ' · 새 판'}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
  return (
    <>
      <div className={styles.modes} role='group' aria-label='빙고 모드'>
        <button aria-pressed={!challenge} onClick={() => switchMode('free')}>
          <Grid3X3 size={15} />
          자유 모드
        </button>
        <button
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
          <b>미션 준비</b>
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
        ref={grid}
        className={styles.grid}
        role='group'
        aria-label='독서 빙고판'
        tabIndex={-1}
        data-started={read > 0}
        style={{ gridTemplateColumns: 'repeat(' + size + ',minmax(0,1fr))' }}
      >
        {board.map((tile, i) => {
          const lastCell = read === board.length - 1 && !tile?.read;
          return (
            <button
              key={i}
              ref={i === 0 ? startFocus : undefined}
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
                    (tile.read ? ' 완독' : '') +
                    (editMode ? ' 편집' : challengeLocked ? '' : ' 위치 고정')
                  : challengeLocked
                    ? '빈칸'
                    : '책 추가')
              }
              aria-pressed={
                tile && !editMode && !challengeLocked ? tile.pinned : undefined
              }
              disabled={
                challengeLocked ||
                (challenge && !ready) ||
                (editMode && !!tile?.read)
              }
              onClick={() => {
                if (challengeLocked || (challenge && !ready)) return;
                if (!tile || editMode) changePanel(i);
                else
                  update(
                    board.map((t, j) =>
                      j === i ? { ...tile, pinned: !tile.pinned } : t
                    )
                  );
              }}
            >
              {tile ? (
                <>
                  <BookFace tile={tile} index={i} />
                  {preparing && tile.pinned && (
                    <span className={styles.pin}>
                      <Pin size={12} fill='currentColor' />
                    </span>
                  )}
                </>
              ) : !challengeLocked ? (
                <Plus size={18} />
              ) : null}
            </button>
          );
        })}
        <BoardFeedback
          grid={grid}
          owner={owner}
          boardId={
            boardKey(game) + ':' + size + ':' + (mission?.startedOn ?? '')
          }
          active={!preparing}
          settled={ready}
          size={size}
          marks={board.map((tile) => (tile?.read ? '1' : '0')).join('')}
        />
      </div>
      <p role='status' className={styles.hint} data-completed={reached}>
        {editMode ? '교체하거나 옮길 미완독 칸을 눌러 주세요.' : hint}
      </p>
      {(canEditChallenge || shufflable || undoBoard || !preparing) && (
        <div className={styles.tools}>
          {canEditChallenge && (
            <button
              disabled={!ready}
              aria-pressed={editMode}
              onClick={() => setEditing(!editMode)}
            >
              <Pencil size={15} aria-hidden />{' '}
              {editMode ? '편집 끝내기' : '판 편집'}
            </button>
          )}
          {!editMode && !challengeLocked && undoBoard && (
            <button
              disabled={!ready}
              onClick={() => {
                update(undoBoard);
              }}
            >
              <Undo2 size={15} aria-hidden /> 되돌리기
            </button>
          )}
          {!editMode && shufflable && (
            <button disabled={!ready} onClick={reshuffle}>
              <Shuffle size={15} aria-hidden /> 다시 섞기
            </button>
          )}
          {!editMode && !preparing && (
            <button
              disabled={!ready}
              data-opens='restart'
              onClick={() => changePanel('restart')}
            >
              <RotateCcw size={15} aria-hidden /> 새로 시작하기
            </button>
          )}
        </div>
      )}
      {!editMode && otherBoard && (
        <>
          <button
            disabled={!ready}
            className={styles.primary}
            onClick={() => {
              setUndo(null);
              save(showBoard(game, otherBoard));
              grid.current?.focus({ preventScroll: true });
            }}
          >
            진행 중인 빙고 보기 <ArrowRight size={16} aria-hidden />
          </button>
          <p>
            {otherBoard === 'challenge'
              ? '도전 모드'
              : `자유 모드 ${otherBoard}×${otherBoard}`}{' '}
            진행 중이에요. 이 판을 끝내면 새 판을 시작할 수 있어요.
          </p>
        </>
      )}
      {!editMode &&
        !(preparing && otherBoard) &&
        (preparing ? (
          <>
            <button
              disabled={!ready}
              className={styles.primary}
              onClick={() => {
                setUndo(null);
                save(startMission(game, library, owner));
                (challenge ? grid.current : startFocus.current)?.focus({
                  preventScroll: true,
                });
              }}
            >
              빙고 시작하기 <ArrowRight size={16} aria-hidden />
            </button>
            <p>
              {challenge
                ? '시작하면 배치가 확정돼요. 이후에는 완독 기록으로 채워져요.'
                : '시작한 날부터 완독한 책이 자동으로 채워져요.'}
            </p>
          </>
        ) : (
          <div className={styles.actions}>
            {!empty && (
              <button
                className={canAdvance ? undefined : styles.primary}
                data-opens='share'
                onClick={() => changePanel('share')}
              >
                <Download size={17} /> 이미지 저장
              </button>
            )}
            {canAdvance && (
              <button
                disabled={!ready}
                className={styles.primary}
                onClick={() => {
                  save(nextMission(game, pool));
                  startFocus.current?.focus({ preventScroll: true });
                }}
              >
                {!challenge && boards[size + 1]
                  ? size + 1 + '×' + (size + 1) + ' 이어하기'
                  : '다음 빙고 도전!'}
              </button>
            )}
          </div>
        ))}
      {history.length > 0 && (
        <button
          className={styles.records}
          data-opens='history'
          onClick={() => changePanel('history')}
        >
          <History size={15} aria-hidden /> 완료한 빙고 {history.length}개
        </button>
      )}
    </>
  );
};

const Restart = ({
  reached,
  close,
  confirm,
}: {
  reached: boolean;
  close: () => void;
  confirm: () => void;
}) => (
  <div className={styles.editor} role='alertdialog' aria-label='새로 시작하기'>
    <b data-panel-start tabIndex={-1}>
      지금 빙고를 정말 끝낼까요?
    </b>
    <p>
      {reached
        ? '완료한 판은 완료한 빙고에 그대로 남아요. 이 판은 비우고 새 판으로 시작해요.'
        : '이 판은 완료한 빙고에 남지 않아요. 놓은 책과 읽음 표시가 사라지고 새 판으로 바뀌어요.'}
    </p>
    <div className={styles.actions}>
      <button onClick={close}>계속하기</button>
      <button className={styles.primary} onClick={confirm}>
        끝내고 새로 시작
      </button>
    </div>
  </div>
);

const dotted = (day: string) => day.replaceAll('-', '.');

const Records = ({
  history,
  owner,
  library,
  close,
}: {
  history: BingoRecord[];
  owner: string;
  library: Book[];
  close: () => void;
}) => {
  const [picked, setPicked] = useState<BingoRecord | null>(null);
  if (picked)
    return (
      <Preview
        result={completionLabel(picked)}
        stamp={picked.finishedOn}
        owner={owner}
        library={library}
        board={picked.board}
        challenge={picked.boardKey === 'challenge'}
        close={() => setPicked(null)}
      />
    );
  return (
    <>
      <b data-panel-start tabIndex={-1}>
        완료한 빙고
      </b>
      <ul className={styles.recordList}>
        {history.map((record) => {
          const { wins, read } = score(record.board);
          const line = new Set(wins.flat());
          return (
            <li key={record.id}>
              <span
                className={styles.recordThumb}
                aria-hidden
                style={{
                  gridTemplateColumns: 'repeat(' + record.size + ',1fr)',
                }}
              >
                {record.board.map((t, i) => (
                  <i key={i} data-read={!!t?.read} data-win={line.has(i)} />
                ))}
              </span>
              <span>
                <b>
                  {record.boardKey === 'challenge'
                    ? '도전 ' + (sizes.indexOf(record.size) + 1) + '단계'
                    : '자유'}{' '}
                  · {record.size}×{record.size} {wins.length}빙고
                </b>
                <small>
                  {dotted(record.startedOn)} ~ {dotted(record.finishedOn)} ·{' '}
                  {completionLabel(record).replace(' 빙고 완료!', '')} · {read}
                  권
                </small>
              </span>
              <button
                aria-label={
                  dotted(record.finishedOn) + ' 완료 빙고 이미지 저장'
                }
                onClick={() => setPicked(record)}
              >
                <Download size={16} aria-hidden />
              </button>
            </li>
          );
        })}
      </ul>
      <div className={styles.actions}>
        <button onClick={close}>판으로 돌아가기</button>
      </div>
    </>
  );
};

const BookFace = ({
  tile,
  lazy = false,
  index,
}: {
  tile: Tile;
  lazy?: boolean;
  index?: number;
}) => {
  return (
    <span className={styles.book} data-bingo-feedback-mark={index}>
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

const BookOptions = ({
  options,
  source,
  query,
  search,
  id,
  select,
}: {
  options: Tile[];
  source: string;
  query: string;
  search: (value: string) => void;
  id: string | null;
  select: (id: string) => void;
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
        role='radiogroup'
        aria-label={source + '에서 선택'}
      >
        {matches.map((tile) => {
          const key = choiceKey(tile);
          const checked = id === key;
          return (
            <label key={key}>
              <input
                type='radio'
                name={group}
                value={key}
                checked={checked}
                onChange={() => select(key)}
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

const AddBook = ({
  pool,
  board,
  close,
  apply,
}: {
  pool: Tile[];
  board: Board;
  close: () => void;
  apply: (t: Tile) => void;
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
  const source = '읽고 싶어요';
  return (
    <div className={styles.editor}>
      <b data-panel-start tabIndex={-1}>
        빈칸에 책 추가
      </b>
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
            <p>제목이 같은 완독 기록과 연결돼요. 공유 이미지에서는 가려져요.</p>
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
          id={id}
          select={setId}
        />
      )}
      <div className={styles.actions}>
        <button onClick={close}>취소</button>
        <button
          className={styles.primary}
          disabled={!next || !!duplicate}
          onClick={() => next && apply(next)}
        >
          추가하기
        </button>
      </div>
    </div>
  );
};

const Preview = ({
  challenge,
  stamp,
  result,
  owner,
  library,
  board,
  close,
}: {
  result: string;
  owner: string;
  library: Book[];
  board: Board;
  challenge: boolean;
  stamp?: string;
  close: () => void;
}) => {
  const catalogKey = shareableCatalogIsbns(board, library, owner).join(',');
  const [catalog, setCatalog] = useState<{
    key: string;
    covers: Map<string, Cover>;
  }>();
  useEffect(() => {
    if (!catalogKey) return;
    const request = new AbortController();
    void loadShareCatalog(catalogKey.split(','), request.signal).then(
      (covers) => {
        if (!request.signal.aborted) setCatalog({ key: catalogKey, covers });
      }
    );
    return () => request.abort();
  }, [catalogKey]);
  if (catalogKey && catalog?.key !== catalogKey)
    return (
      <>
        <b data-panel-start tabIndex={-1}>
          공유 미리보기
        </b>
        <p role='status'>공개 표지를 확인하고 있어요…</p>
        <button onClick={close}>판으로 돌아가기</button>
      </>
    );
  const tiles = shareTiles(
    board,
    library,
    owner,
    catalogKey ? catalog?.covers : undefined
  );
  const hidden = tiles.filter((t) => t && !t.book).length;
  return (
    <Poster
      key={JSON.stringify(tiles)}
      result={result}
      tiles={tiles}
      stamp={stamp}
      hidden={hidden}
      challenge={challenge}
      close={close}
    />
  );
};

const Poster = ({
  result,
  challenge,
  stamp,
  tiles,
  hidden,
  close,
}: {
  result: string;
  tiles: ReturnType<typeof shareTiles>;
  hidden: number;
  challenge: boolean;
  stamp?: string;
  close: () => void;
}) => {
  const [image, setImage] = useState<{
    url: string;
    file: File;
    shareable: boolean;
  } | null>(null);
  const [notice, setNotice] = useState('');
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true;
    let url = '';
    import('./poster')
      .then(({ makePoster }) => makePoster(tiles, challenge, result))
      .then((blob) => {
        if (!active) return;
        const file = new File(
          [blob],
          'page0127-bingo-' +
            (stamp ?? toKstDateKey(new Date())).replaceAll('-', '') +
            (challenge && tiles.length === 64 && tiles.every((t) => t?.read)
              ? '-64'
              : '') +
            '.png',
          { type: 'image/png' }
        );
        url = URL.createObjectURL(file);
        let shareable = false;
        try {
          shareable =
            !!navigator.share && !!navigator.canShare?.({ files: [file] });
        } catch {
          /* File downloads still work. */
        }
        setImage({ file, url, shareable });
      })
      .catch(() => {
        if (active) setNotice('이미지를 만들지 못했어요.');
      });
    return () => {
      active = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [challenge, stamp, tiles, result, retry]);
  async function share() {
    if (!image) return;
    try {
      await navigator.share({ files: [image.file] });
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') return;
      setNotice('공유 메뉴를 열 수 없어요. PNG 다운로드를 이용해 주세요.');
    }
  }
  return (
    <>
      <b data-panel-start tabIndex={-1}>
        {tiles.every((t) => t?.read) ? '완성한 빙고판' : '공유 미리보기'}
      </b>
      {image ? (
        // eslint-disable-next-line @next/next/no-img-element -- Native long-press save on mobile.
        <img
          className={styles.preview}
          src={image.url}
          alt='저장할 독서 빙고 이미지'
        />
      ) : notice ? (
        <button
          onClick={() => {
            setNotice('');
            setRetry((n) => n + 1);
          }}
        >
          다시 만들기
        </button>
      ) : (
        <p role='status'>이미지를 만들고 있어요…</p>
      )}
      {hidden > 0 && (
        <p>비공개·직접 추가·공개 미확인 책 {hidden}권을 가렸어요.</p>
      )}
      {image && (
        <p>
          {image.shareable ? '공유 메뉴에서 저장하거나 ' : ''}
          이미지를 길게 눌러 보세요.
        </p>
      )}
      {notice && <p role='status'>{notice}</p>}
      {image?.shareable && (
        <button className={styles.primary} onClick={share}>
          사진 저장 · 공유
        </button>
      )}
      <div className={styles.actions}>
        <button onClick={close}>판으로 돌아가기</button>
        {image && (
          <a
            className={image.shareable ? undefined : styles.primary}
            href={image.url}
            download={image.file.name}
            onClick={() =>
              setNotice('파일 앱이나 브라우저 다운로드 목록을 확인해 주세요.')
            }
          >
            PNG 다운로드
          </a>
        )}
      </div>
    </>
  );
};

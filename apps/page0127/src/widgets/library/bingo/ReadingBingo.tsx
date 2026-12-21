'use client';

import { useEffect, useEffectEvent, useId, useRef, useState } from 'react';

import { useRouter } from 'next/navigation';

import * as Dialog from '@radix-ui/react-dialog';
import * as Popover from '@radix-ui/react-popover';
import { CoverImage } from '@repo/ui';
import {
  ArrowRight,
  Check,
  ChevronDown,
  Download,
  Grid3X3,
  Pin,
  Plus,
  Trophy,
  X,
} from 'lucide-react';

import { type Book, toCoverSource } from '@/entities/book';

import { accountSession, type AccountState } from './account';
import {
  boardKey,
  completionLabel,
  nextMission,
  startMission,
  syncCompletions,
} from './autoFill';
import { BingoProgress } from './BingoProgress';
import {
  available,
  type Board,
  candidates,
  draw,
  type Game,
  manualTile,
  normalized,
  score,
  shareTiles,
  sizes,
  type Tile,
} from './board';
import { ChallengeResult } from './ChallengeResult';
import { firstEdition } from './edition';
import { bingoColors } from './progress';

import styles from './bingo.module.css';

type Panel = 'share' | number | null;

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
                  : '빙고판이나 완독 기록이 달라져 저장을 멈췄어요.'}{' '}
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
  const archived = status === 'archive';
  const tracking =
    !preview && !archived && status !== 'conflict' && !!game.auto;
  const queue = game.auto?.queues[boardKey(game)];
  const preparing = !queue && !archived;
  const eligible = preview ? [] : library;
  const { wins, read } = score(board);
  const winning = new Set(wins.flat());
  const reached = !preparing && wins.length >= size;
  const canAdvance = reached && !final && !archived;
  const ready = status === 'saved' || status === 'demo';
  const mission = game.missions?.[boardKey(game)];
  const result = reached ? completionLabel(mission) : '';
  const startFocus = useRef<HTMLButtonElement>(null);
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
    save(
      mode === 'free' || game.challenge
        ? { ...game, mode }
        : { ...game, mode, challenge: draw(3, pool) }
    );
  }
  function selectSize(n: number) {
    if (boards[n]) save({ ...game, size: n });
    else if (!archived)
      save(
        reached && n === size + 1
          ? nextMission(game, pool)
          : { ...game, size: n, boards: { ...boards, [n]: draw(n, pool) } }
      );
  }
  function update(next: Board) {
    const edited = challenge
      ? { ...game, challenge: next }
      : { ...game, boards: { ...boards, [size]: next } };
    save(tracking ? syncCompletions(edited, library, owner, edition) : edited);
  }
  if (panel === 'share')
    return (
      <Preview
        result={result}
        edition={edition}
        owner={owner}
        library={library}
        board={board}
        challenge={challenge}
        close={() => changePanel(null)}
      />
    );
  if (selected !== null && !board[selected] && !archived) {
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
  const hint = archived
    ? result || '지난 빙고판이에요.'
    : preparing
      ? empty
        ? '빈칸에 책을 더하거나 빈 판으로 시작할 수 있어요.'
        : '표지를 누르면 그 자리에 고정돼요.'
      : result ||
        (reached
          ? '빙고 완료!'
          : preview
            ? edition + '년 1월 1일부터 완독 기록이 반영돼요.'
            : queue?.length
              ? '기다리는 완독이 있어요. 핀을 풀면 채워져요.'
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
                    (tile.read ? ' 완독' : '') +
                    (archived ? '' : ' 위치 고정')
                  : archived
                    ? '빈칸'
                    : '책 추가')
              }
              aria-pressed={tile && !archived ? tile.pinned : undefined}
              onClick={() => {
                if (!tile) changePanel(i);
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
                  <BookFace tile={tile} />
                  {tile.pinned && (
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
      <p role='status' className={styles.hint} data-completed={reached}>
        {hint}
      </p>
      {preparing ? (
        <>
          <button
            disabled={!ready}
            className={styles.primary}
            onClick={() => {
              save(startMission(game, eligible, owner, edition));
              startFocus.current?.focus({ preventScroll: true });
            }}
          >
            {preview ? '내년 빙고 시작하기' : '빙고 시작하기'}{' '}
            <ArrowRight size={16} aria-hidden />
          </button>
          <p>
            {preview ? edition + '년 1월 1일부터' : '시작 후'} 서재에 등록한
            완독만 반영돼요.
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
      )}
    </>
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
  edition,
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
  edition: number;
  close: () => void;
}) => {
  const tiles = shareTiles(board, library, owner);
  const hidden = tiles.filter((t) => t && !t.book).length;
  return (
    <Poster
      key={JSON.stringify(tiles)}
      result={result}
      tiles={tiles}
      edition={edition}
      hidden={hidden}
      challenge={challenge}
      close={close}
    />
  );
};

const Poster = ({
  result,
  challenge,
  edition,
  tiles,
  hidden,
  close,
}: {
  result: string;
  tiles: ReturnType<typeof shareTiles>;
  hidden: number;
  challenge: boolean;
  edition: number;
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
      .then(({ makePoster }) => makePoster(tiles, challenge, edition, result))
      .then((blob) => {
        if (!active) return;
        const file = new File(
          [blob],
          'page0127-bingo-' +
            edition +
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
  }, [challenge, edition, tiles, result, retry]);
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

import { boardKey, playingKeys, showBoard } from './autoFill';
import { bingoLines, type Game, score } from './board';

export function activeBoard(game: Game) {
  const key = playingKeys(game)[0];
  return key && key !== boardKey(game) ? showBoard(game, key) : game;
}

export const BingoEntry = ({
  game,
  failed,
  loading,
}: {
  game: Game | null;
  failed: boolean;
  loading?: boolean;
}) => {
  const selected = game && activeBoard(game);
  const board =
    selected &&
    (selected.mode === 'challenge'
      ? selected.challenge
      : selected.boards[selected.size]);
  const size = board ? Math.sqrt(board.length) : 3;
  const started = selected && selected.auto?.queues[boardKey(selected)];
  const { read, wins } = score(board ?? Array(9).fill(null));
  const filled = board?.filter(Boolean).length ?? 0;
  const left = Math.min(
    ...bingoLines(size).map(
      (line) => line.filter((i) => !board?.[i]?.read).length
    )
  );
  const progress = wins.length
    ? wins.length + '줄 완성'
    : '첫 줄까지 ' + left + '권';
  const label = loading
    ? '불러오는 중'
    : failed
      ? '다시 불러오기'
      : started
        ? wins.length >= size
          ? '결과 보기'
          : '빙고판 보기'
        : filled > 0
          ? '이어서 만들기'
          : '만들기';
  return (
    <>
      <span
        className='grid size-10 shrink-0 gap-0.5'
        aria-hidden
        style={{ gridTemplateColumns: `repeat(${size},1fr)` }}
      >
        {Array.from({ length: size * size }, (_, i) => (
          <span
            key={i}
            className={`rounded-[2px] ${board?.[i]?.read ? 'bg-teal-500' : board?.[i] ? 'bg-blue-300' : 'bg-blue-100 dark:bg-slate-600'}`}
          />
        ))}
      </span>
      <span className='flex-1 text-left'>
        <strong className='block text-sm'>독서 빙고</strong>
        <span className='text-xs font-normal text-text-subtle'>
          {loading
            ? '진행 상황을 확인하고 있어요'
            : failed
              ? '진행 상태를 확인해 주세요'
              : started
                ? wins.length >= size
                  ? '목표 달성 · ' + progress
                  : read + '/' + size * size + '권 완독 · ' + progress
                : filled > 0
                  ? '준비 중 · ' + filled + ' / ' + size * size + '칸 선택'
                  : '읽고 싶은 책으로 한 줄씩 채워요'}
        </span>
      </span>
      <span className='text-xs font-bold text-primary'>{label}</span>
    </>
  );
};

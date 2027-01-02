export type LibraryProgress = {
  goalPercent?: number;
  bingo?: { size: number; lines: number };
};

export type LibraryProgressVisibility = Record<'goal' | 'bingo', boolean>;

export function parseLibraryProgress(value: unknown): LibraryProgress | null {
  if (!value || typeof value !== 'object') return null;
  const { goalPercent, bingo } = value as LibraryProgress;
  const result: LibraryProgress = {};
  if (
    typeof goalPercent === 'number' &&
    Number.isInteger(goalPercent) &&
    goalPercent >= 0 &&
    goalPercent <= 100
  )
    result.goalPercent = goalPercent;
  if (
    bingo &&
    [3, 4, 5, 6, 7, 8].includes(bingo.size) &&
    Number.isInteger(bingo.lines) &&
    bingo.lines >= 0 &&
    bingo.lines <= bingo.size * 2 + 2
  ) {
    result.bingo = { size: bingo.size, lines: bingo.lines };
  }
  return result.goalPercent !== undefined || result.bingo ? result : null;
}

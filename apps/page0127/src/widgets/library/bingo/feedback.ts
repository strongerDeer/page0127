import { bingoLines } from './board';

function nearCells(lines: number[][], marks: string) {
  const cells = new Set<number>();
  for (const line of lines) {
    const unread = line.filter((i) => marks[i] !== '1');
    if (unread.length === 1) cells.add(unread[0]);
  }
  return cells;
}

export function newBoardFeedback(previous: string, current: string) {
  // An undo, reset or corrected record can remove existing marks. Treat it
  // as a new baseline, so rearranged books never look like new completions.
  if (
    previous.length !== current.length ||
    [...previous].some((mark, i) => mark === '1' && current[i] !== '1')
  )
    return null;
  const read = [...current].flatMap((mark, i) =>
    mark === '1' && previous[i] !== '1' ? [i] : []
  );
  if (!read.length) return null;

  const lines = bingoLines(Math.sqrt(current.length));
  const newRead = new Set(read);
  const wins = lines.filter(
    (line) =>
      line.some((i) => newRead.has(i)) && line.every((i) => current[i] === '1')
  );

  const candidates = nearCells(lines, current);
  const [candidate] = candidates;
  const near =
    candidates.size === 1 && !nearCells(lines, previous).has(candidate)
      ? candidate
      : null;
  return { read, wins, near };
}

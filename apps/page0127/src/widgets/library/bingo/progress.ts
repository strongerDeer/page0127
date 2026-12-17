import { sizes } from './board';

// The modal and the exported image use the same completed-line count.
export const bingoColors = {
  blue: '#174f9c',
  mint: '#19b99c',
  pending: '#d4eee8',
  last: '#c7faee',
  hint: '#007761',
};

export function boardProgress(
  size: number,
  read: number,
  wins: number,
  challenge: boolean
) {
  const capacity = size * size;
  const complete = read === capacity;
  const last = read === capacity - 1;
  const stage = sizes.indexOf(size) + 1;
  const final = size === sizes.at(-1);
  const reached = wins >= size;
  let hint = '';
  if (last) hint = '완주까지 1권';
  else if (challenge && final && reached) hint = '모든 단계 완료';
  else if (!complete && reached) hint = '목표 달성';
  else if (!wins) hint = '목표 ' + size + '빙고';
  else if (!reached) hint = '목표까지 ' + (size - wins) + '줄';
  return {
    dots: Array.from({ length: 2 * size + 2 }, (_, i) => i < wins),
    level: challenge ? stage + '단계' : size + '×' + size,
    count: complete ? capacity + '권 완주' : read + ' / ' + capacity + '권',
    hint,
    last,
  };
}

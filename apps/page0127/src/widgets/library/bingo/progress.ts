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
  return {
    dots: Array.from({ length: 2 * size + 2 }, (_, i) => i < wins),
    level: challenge ? stage + '단계' : size + '×' + size,
    count: complete ? capacity + '권 완주' : read + ' / ' + capacity + '권',
    hint: complete
      ? challenge && size === sizes.at(-1)
        ? '모든 단계 완료'
        : ''
      : last
        ? '완주까지 1권'
        : wins === 1
          ? '첫 줄 완성'
          : '',
    last,
  };
}

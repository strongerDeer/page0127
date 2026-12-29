import { describe, expect, it } from 'vitest';

import { newBoardFeedback } from './feedback';

const marks = (...read: number[]) =>
  Array.from({ length: 9 }, (_, index) =>
    read.includes(index) ? '1' : '0'
  ).join('');

describe('newBoardFeedback', () => {
  it.each([
    { line: [0, 1, 2] },
    { line: [0, 3, 6] },
    { line: [0, 4, 8] },
    { line: [2, 4, 6] },
  ])('draws a newly completed line $line', ({ line }) => {
    const [first, second, last] = line;
    expect(newBoardFeedback(marks(first, second), marks(...line))).toEqual({
      read: [last],
      wins: [line],
      near: null,
    });
  });

  it('draws only the lines completed by this update', () => {
    const firstRow = [0, 1, 2];
    expect(
      newBoardFeedback(marks(...firstRow, 3, 5), marks(...firstRow, 3, 4, 5, 6))
    ).toMatchObject({
      read: [4, 6],
      wins: [
        [0, 3, 6],
        [3, 4, 5],
        [2, 4, 6],
      ],
    });
  });

  it('circles one new candidate shared by two lines', () => {
    expect(newBoardFeedback(marks(), marks(1, 3, 5, 7))).toEqual({
      read: [1, 3, 5, 7],
      wins: [],
      near: 4,
    });
  });

  it('omits the circle when several different squares could make bingo', () => {
    expect(newBoardFeedback(marks(0), marks(0, 1, 8))).toMatchObject({
      near: null,
    });
  });

  it('keeps an already known candidate quiet on later updates', () => {
    expect(newBoardFeedback(marks(1, 7), marks(1, 3, 5, 7))).toMatchObject({
      near: null,
    });
  });

  it('treats unchanged, corrected, and resized boards as baselines', () => {
    expect(newBoardFeedback(marks(0, 1), marks(0, 1))).toBeNull();
    expect(newBoardFeedback(marks(0, 1), marks(0, 2))).toBeNull();
    expect(newBoardFeedback(marks(0, 1), '0'.repeat(16))).toBeNull();
  });
});

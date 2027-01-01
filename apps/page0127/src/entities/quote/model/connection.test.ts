import { expect, it } from 'vitest';

import { closestPair } from './connection';
const items = ['a', 'a', 'b', 'c'].map((isbn, i) => ({
  isbn,
  id: String(i),
  text: '문장 ' + i,
}));
const vectors = new Map([
  ['0', [1, 0]],
  ['1', [0.99, 0.1]],
  ['2', [0.8, -0.6]],
  ['3', [0, 1]],
]);
it('같은 책의 문장이 더 가까워도 다른 책에서 찾는다', () => {
  expect(closestPair(items, vectors)?.map((x) => x.id)).toEqual(['0', '2']);
});
it('같은 문장만 있거나 책이 한 권이면 연결하지 않는다', () => {
  expect(closestPair(items.slice(0, 2), vectors)).toBeUndefined();
  expect(
    closestPair(
      items.map((item) => ({ ...item, text: '같은 문장' })),
      vectors
    )
  ).toBeUndefined();
});

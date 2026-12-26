import { expect, it } from 'vitest';

import { typingCards } from './typingCards';
it('필사 페이지에서 두 작품을 서로 오갈 수 있다', () => {
  expect(typingCards.map((card) => card.href).sort()).toEqual([
    '/typing/christmas-carol',
    '/typing/little-prince',
  ]);
});

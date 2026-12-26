import { expect, it } from 'vitest';

import { orderedTypingCards } from './typingCards';
it.each([
  ['2026-11-30T14:59:59Z', 'little-prince'],
  ['2026-11-30T15:00:00Z', 'christmas-carol'],
  ['2026-12-31T14:59:59Z', 'christmas-carol'],
  ['2026-12-31T15:00:00Z', 'little-prince'],
])('한국 시간 12월에만 캐럴을 먼저 보여 준다 %s', (instant, first) => {
  const cards = orderedTypingCards(new Date(instant));
  expect(cards[0].slug).toBe(first);
  expect(new Set(cards.map((card) => card.href))).toEqual(
    new Set(['/typing/christmas-carol', '/typing/little-prince'])
  );
});

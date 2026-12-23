import { renderToStaticMarkup } from 'react-dom/server';

import { expect, it } from 'vitest';

import { bookLockBox, PrivateBookLock } from './PrivateBookLock';

it.each([
  [14, 203, 0],
  [144, 203, 0],
  [4, 40, 0],
  [54.4, 79.2, 14],
])('책 %s×%s의 잠금 표시는 하단 중앙에 놓고 배경판을 그리지 않는다', (width, height, minSize) => {
  const { left, top, size } = bookLockBox(width, height, minSize);
  expect(left + size / 2).toBeCloseTo(width / 2);
  expect(height - top - size).toBeCloseTo(height * 0.045);
  expect(size).toBeLessThan(width);
  const props = { width, height, minSize };
  const owner = renderToStaticMarkup(<PrivateBookLock {...props} />);
  const guest = renderToStaticMarkup(<PrivateBookLock {...props} masked />);
  expect(owner.replace('="owner"', '="masked"')).toBe(guest);
  expect(owner.match(/<rect /g)).toHaveLength(1);
});

it('책상에 눕힌 책은 같은 밑면 기준으로 돌려 놓는다', () => {
  const upright = bookLockBox(12, 200);
  const lying = bookLockBox(200, 12);
  expect(lying.size).toBe(upright.size);
  expect(lying.top).toBeCloseTo(upright.left);
  expect(lying.left).toBeCloseTo(200 - upright.top - upright.size);
});

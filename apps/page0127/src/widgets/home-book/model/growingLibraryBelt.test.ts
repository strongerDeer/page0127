import { expect, it } from 'vitest';

import { growingLibraryBelt } from './growingLibraryBelt';

it('uses the private room entry for a member with room access', () => {
  expect(growingLibraryBelt({ use: true, view: true })).toMatchObject({
    href: '/library/room',
    cta: '내 자라는 서재로',
  });
});

it('uses the official public room for a signed-out visitor', () => {
  expect(growingLibraryBelt({ use: false, view: true })).toMatchObject({
    href: '/page0127/room',
    cta: '공식 서재 구경하기',
  });
});

it('does not link to a room the visitor cannot open', () => {
  expect(growingLibraryBelt({ use: false, view: false })).toBeNull();
});

import { expect, it, vi } from 'vitest';

import { fillSnapshotSpine } from './fillSnapshotSpine';

import type { SpineProfile } from '@/entities/book/model/spinePresentation';

const fixture = (pending: boolean) => {
  const fill = vi.fn();
  const lowerFill = vi.fn();
  const before = vi.fn();
  const lower = { setAttribute: lowerFill };
  const offset = {
    hasAttribute: () => pending,
    setAttribute: fill,
    cloneNode: () => lower,
  };
  const image = {
    previousElementSibling: offset,
    parentElement: {
      querySelector: () => ({ getAttribute: () => '#102030' }),
    },
    getAttribute: (name: 'x' | 'y' | 'width' | 'height') =>
      ({ x: 8, y: 20, width: 8, height: 60 })[name],
    before,
  } as unknown as SVGImageElement;
  return { image, fill, lowerFill, before, lower };
};

it('fills pending spine margins using the same two colors as the book image', async () => {
  const { image, fill, lowerFill, before, lower } = fixture(true);
  const profile: SpineProfile = {
    aspect: 0.1,
    sides: { color: '#152948', lower: '#ae321c', split: 0.6 },
  };
  await fillSnapshotSpine(
    image,
    'spine',
    new Map([['spine', Promise.resolve(profile)]])
  );
  expect(fill).toHaveBeenLastCalledWith('fill', '#152948');
  expect(lowerFill).toHaveBeenCalledWith('y', '56');
  expect(lowerFill).toHaveBeenCalledWith('height', '24');
  expect(lowerFill).toHaveBeenCalledWith('fill', '#ae321c');
  expect(before).toHaveBeenCalledWith(lower);
});

it('uses the existing shelf color if analysis is unavailable and leaves ready bindings intact', async () => {
  const pending = fixture(true);
  const ready = fixture(false);
  const cache = new Map([['spine', Promise.resolve(null)]]);
  await fillSnapshotSpine(pending.image, 'spine', cache);
  await fillSnapshotSpine(ready.image, 'spine', cache);
  expect(pending.fill).toHaveBeenCalledExactlyOnceWith('fill', '#102030');
  expect(ready.fill).not.toHaveBeenCalled();
});

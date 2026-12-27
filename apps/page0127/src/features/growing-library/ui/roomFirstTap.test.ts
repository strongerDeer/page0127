import { runInNewContext } from 'node:vm';
import { expect, it } from 'vitest';

import { ROOM_FIRST_TAP, type RoomTapFrame } from './roomFirstTap';

const createFrame = () => {
  class Target {
    constructor(readonly id: string | null) {}
    closest(selector: string) {
      return selector === '[data-book-id]' && this.id ? this : null;
    }
    getAttribute() { return this.id; }
  }
  const listeners = new Map<string, (event: { target: Target }) => void>();
  const frame = {
    addEventListener: listeners.set.bind(listeners),
    removeEventListener: listeners.delete.bind(listeners),
    contains: () => true,
  };
  runInNewContext(ROOM_FIRST_TAP, {
    document: { currentScript: { parentElement: frame } },
    Element: Target,
  });
  return {
    fire: (type: string, id: string | null = null) =>
      listeners.get(type)?.({ target: new Target(id) }),
    take: () => (frame as unknown as RoomTapFrame).takeRoomTap?.(),
    listeners,
  };
};

it('연결 전 마지막으로 누른 책만 한 번 열고 초기 수신기를 제거한다', () => {
  const { fire, take, listeners } = createFrame();
  fire('click', 'a');
  fire('click', 'b');
  expect(take()).toBe('b');
  expect(take()).toBeUndefined();
  expect(listeners.size).toBe(0);
});

it.each(['pointerdown', 'pointercancel', 'click'])(
  '다음 조작이 %s이면 이전 탭을 취소한다. 가린 책도 대상을 만들지 않는다',
  (type) => {
    const { fire, take } = createFrame();
    fire('click', 'a');
    fire(type);
    expect(take()).toBeUndefined();
  }
);

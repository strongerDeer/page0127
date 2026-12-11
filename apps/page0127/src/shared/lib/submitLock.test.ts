import { describe, expect, it } from 'vitest';

import { createSubmitLock } from './submitLock';

/** 바깥에서 풀어 줄 수 있는 Promise — "아직 저장 중" 상태를 흉내 낸다 */
const deferred = () => {
  let resolve!: () => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<void>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

describe('createSubmitLock', () => {
  it('첫 제출이 끝나기 전 두 번째 제출은 실행하지 않는다', async () => {
    const lock = createSubmitLock();
    const first = deferred();
    let calls = 0;
    const save = async () => {
      calls += 1;
      await first.promise;
    };

    const a = lock.run(save);
    const b = lock.run(save); // 연달아 누른 두 번째 클릭

    expect(calls).toBe(1);
    expect(await b).toEqual({ ran: false });
    first.resolve();
    expect(await a).toEqual({ ran: true, value: undefined });
  });

  it('잠금은 await 사이에도 유지된다 — 문장 저장 같은 후처리 동안에도 잠겨 있다', async () => {
    const lock = createSubmitLock();
    const quotes = deferred();
    const run = lock.run(async () => {
      await Promise.resolve(); // 책 등록이 끝난 시점
      await quotes.promise; // 문장 저장 중
    });

    await Promise.resolve();
    expect(lock.isLocked()).toBe(true);
    quotes.resolve();
    await run;
    expect(lock.isLocked()).toBe(false);
  });

  it('끝나면 다시 제출할 수 있다 — 연속 등록', async () => {
    const lock = createSubmitLock();
    await lock.run(async () => 'first');
    expect(await lock.run(async () => 'second')).toEqual({
      ran: true,
      value: 'second',
    });
  });

  it('실패해도 잠금을 푼다 — 버튼이 죽은 채로 남지 않게', async () => {
    const lock = createSubmitLock();
    await expect(
      lock.run(async () => {
        throw new Error('network');
      })
    ).rejects.toThrow('network');
    expect(lock.isLocked()).toBe(false);
  });

  it('상태가 바뀔 때마다 알린다 — 화면의 버튼 잠금과 맞추기 위해', async () => {
    const changes: boolean[] = [];
    const lock = createSubmitLock((locked) => changes.push(locked));
    await lock.run(async () => undefined);
    expect(changes).toEqual([true, false]);
  });
});

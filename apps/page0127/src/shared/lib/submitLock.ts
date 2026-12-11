/**
 * 제출 잠금 — "저장 중에 다시 누른 클릭"을 버린다.
 *
 * 왜 state 만으로는 안 되나:
 * state 는 다음 렌더에서야 버튼에 반영된다. 그 사이(또는 await 사이에 다른 플래그가
 * 먼저 풀린 틈)에 들어온 클릭은 막지 못한다. 여기 `locked` 는 일반 변수라 대입 즉시
 * 바뀌므로 두 번째 호출이 **동기적으로** 걸러진다.
 *
 * 예전 /books/add 는 `isCreating`(createBook 의 finally 에서 먼저 내려감)으로 잠갔는데,
 * 그 뒤의 문장 저장·서재 이동 await 동안 버튼이 되살아나 같은 책이 두 번 담길 수 있었다.
 *
 * @param onChange 잠금 상태가 바뀔 때 — 화면 버튼의 disabled 와 맞추는 데 쓴다
 */
export type SubmitLockResult<T> = { ran: true; value: T } | { ran: false };

export const createSubmitLock = (onChange?: (locked: boolean) => void) => {
  let locked = false;

  const set = (next: boolean) => {
    locked = next;
    onChange?.(next);
  };

  return {
    isLocked: () => locked,
    /** 잠겨 있으면 fn 을 부르지 않고 `{ ran: false }`. 끝나면(실패해도) 잠금을 푼다 */
    run: async <T>(fn: () => Promise<T>): Promise<SubmitLockResult<T>> => {
      if (locked) return { ran: false };
      set(true);
      try {
        return { ran: true, value: await fn() };
      } finally {
        set(false);
      }
    },
  };
};

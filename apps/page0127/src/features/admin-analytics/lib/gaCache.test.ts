import { describe, expect, it, vi } from 'vitest';

vi.mock('next/cache', () => ({ unstable_cache: vi.fn() }));

import { recoverNotCacheable, throwUnlessOk } from './gaCache';

type R = { status: 'ok'; n: number } | { status: 'error'; message: string };

describe('throwUnlessOk → recoverNotCacheable', () => {
  // 실제로는 둘 사이에 unstable_cache 가 끼어 'ok' 만 저장한다
  const wrap = (load: (n: number) => Promise<R>) =>
    recoverNotCacheable(throwUnlessOk(load));

  it('ok 는 그대로 돌려준다', async () => {
    const r = await wrap(async (n) => ({ status: 'ok', n }))(3);
    expect(r).toEqual({ status: 'ok', n: 3 });
  });

  it('error 결과는 안쪽에서 던지고(저장 안 됨) 바깥에서 결과로 되돌린다', async () => {
    const inner = throwUnlessOk<[number], R>(async () => ({
      status: 'error',
      message: '502',
    }));
    await expect(inner(1)).rejects.toThrow('ga-result-not-cacheable');
    const r = await recoverNotCacheable(inner)(1);
    expect(r).toEqual({ status: 'error', message: '502' });
  });

  it('다른 오류는 삼키지 않는다', async () => {
    const run = wrap(async () => {
      throw new Error('boom');
    });
    await expect(run(1)).rejects.toThrow('boom');
  });
});

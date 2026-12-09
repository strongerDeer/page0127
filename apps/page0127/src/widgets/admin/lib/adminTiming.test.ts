import { afterEach, describe, expect, it, vi } from 'vitest';

import { timeAdminStep } from './adminTiming';

describe('timeAdminStep', () => {
  afterEach(() => vi.restoreAllMocks());

  const clock = (...ticks: number[]) => {
    const fn = vi.fn<() => number>();
    ticks.forEach((t) => fn.mockReturnValueOnce(t));
    return fn;
  };

  // 운영 빌드는 removeConsole 로 log 를 지운다 — warn 이어야 Vercel 로그에 남는다
  it('결과를 그대로 돌려주고 단계 이름과 걸린 ms 를 warn 으로 남긴다', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const result = await timeAdminStep(
      'auth',
      async () => 'ok',
      clock(1_000, 1_420)
    );
    expect(result).toBe('ok');
    expect(warn).toHaveBeenCalledWith('[admin-timing] auth 420ms');
  });

  it('실패해도 시간은 남기고 에러는 그대로 던진다', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    await expect(
      timeAdminStep(
        'nav-badges',
        async () => {
          throw new Error('boom');
        },
        clock(0, 5_000)
      )
    ).rejects.toThrow('boom');
    expect(warn).toHaveBeenCalledWith('[admin-timing] nav-badges 5000ms');
  });
});

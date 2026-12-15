import { afterEach, expect, it, vi } from 'vitest';

import { getTypingWork } from '@/entities/typing/content/works';

import {
  prepareResume,
  rememberCompletion,
  takeCompletion,
} from '../model/guestProgress';
import { recordTypingPageAction } from './typingActions';

const mocks = vi.hoisted(() => ({ rpc: vi.fn(), typer: vi.fn() }));
vi.mock('next/headers', () => ({ headers: async () => new Headers() }));
vi.mock('@/shared/config/supabase/server', () => ({
  createClient: async () => ({ rpc: mocks.rpc }),
}));
vi.mock('./typingTicket', () => ({
  currentTyper: mocks.typer,
  readWindowMs: () => null,
  ticketKey: () => '',
}));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});
it('비회원이 완료한 쪽을 로그인 후 진행도에 한 번만 넘기고 타수는 넘기지 않는다', async () => {
  const work = getTypingWork('little-prince')!;
  const [first, second] = work.fullSheets;
  const store = new Map<string, string>();
  vi.stubGlobal('sessionStorage', {
    setItem: store.set.bind(store),
    getItem: store.get.bind(store),
    removeItem: store.delete.bind(store),
  });
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  rememberCompletion({
    workId: work.id,
    mode: 'full',
    pageKey: first.key,
    nextKey: second.key,
    durationMs: 30000,
    text: first.text,
    typed: first.text,
  });
  prepareResume(work.id);
  const pending = takeCompletion(work.id, 'full', second.key)!;
  const input = {
    workId: work.id,
    pageKey: pending.pageKey,
    durationMs: pending.durationMs,
    typed: pending.typed,
    token: null,
    cpm: 0,
    assisted: false,
  };
  mocks.typer
    .mockResolvedValueOnce({ owner: 'guest', user: null })
    .mockResolvedValueOnce({ owner: 'u:reader', user: { id: 'reader' } });
  expect((await recordTypingPageAction(input)).ok).toBe(false);
  mocks.rpc.mockResolvedValueOnce({ error: null });
  expect((await recordTypingPageAction(input)).ok).toBe(true);
  expect(mocks.rpc).toHaveBeenCalledExactlyOnceWith(
    'record_typing_page',
    expect.objectContaining({
      p_work: work.id,
      p_page_key: first.key,
      p_chars: first.text.length,
      p_cpm: 0,
      p_accuracy: 100,
    })
  );
  expect(takeCompletion(work.id, 'full', second.key)).toBeNull();
});

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { createTimeoutFetch, DB_TIMEOUT_MARKER } from './timeout';

// signal 이 끊기면 그 reason 으로 거절하는 가짜 fetch — 실제 fetch 와 같은 동작
const hangingFetch = (_input: RequestInfo | URL, init?: RequestInit) =>
  new Promise<Response>((_resolve, reject) => {
    if (init?.signal?.aborted) return reject(init.signal.reason);
    init?.signal?.addEventListener('abort', () => reject(init.signal?.reason));
  });

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const REST_URL = 'https://x.supabase.co/rest/v1/hero_slides';

describe('createTimeoutFetch', () => {
  it('상한에 걸리면 이름은 AbortError, 메시지에 db-timeout 표식이 실린다', async () => {
    vi.stubGlobal('fetch', vi.fn(hangingFetch));
    const timeoutFetch = createTimeoutFetch({ dbMs: 5, retryMs: 5 });

    const error = await timeoutFetch(
      'https://x.supabase.co/rest/v1/books'
    ).catch((e: unknown) => e);

    // postgrest-js 재시도 가드가 name 으로 판정한다 — 바뀌면 상한이 무너진다
    expect((error as DOMException).name).toBe('AbortError');
    expect((error as DOMException).message).toContain(DB_TIMEOUT_MARKER);
  });

  it('읽기가 상한에 걸리면 새 연결로 한 번 더 보내고, 그 응답을 돌려준다', async () => {
    // 첫 요청은 죽은 연결처럼 매달리고, 두 번째는 바로 온다
    const fetchMock = vi
      .fn()
      .mockImplementationOnce(hangingFetch)
      .mockResolvedValueOnce(new Response('[]', { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);

    const res = await createTimeoutFetch({ dbMs: 5, retryMs: 50 })(REST_URL);

    expect(res.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(console.warn).toHaveBeenCalledOnce();
  });

  it('다시 보내도 안 오면 한 번만 더 시도하고 db-timeout 으로 끊는다', async () => {
    const fetchMock = vi.fn(hangingFetch);
    vi.stubGlobal('fetch', fetchMock);

    const error = await createTimeoutFetch({ dbMs: 5, retryMs: 5 })(
      REST_URL
    ).catch((e: unknown) => e);

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect((error as DOMException).name).toBe('AbortError');
    expect((error as DOMException).message).toContain(DB_TIMEOUT_MARKER);
  });

  it('POST(rpc)는 두 번 반영될 수 있어 다시 보내지 않는다', async () => {
    const fetchMock = vi.fn(hangingFetch);
    vi.stubGlobal('fetch', fetchMock);

    await createTimeoutFetch({ dbMs: 5, retryMs: 5 })(
      'https://x.supabase.co/rest/v1/rpc/increment_rate_limit',
      { method: 'POST' }
    ).catch(() => {});

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('인증 요청은 다시 보내지 않는다', async () => {
    const fetchMock = vi.fn(hangingFetch);
    vi.stubGlobal('fetch', fetchMock);

    await createTimeoutFetch({ authMs: 5, retryMs: 5 })(
      'https://x.supabase.co/auth/v1/user'
    ).catch(() => {});

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('호출자가 취소한 요청은 다시 보내지 않는다', async () => {
    const fetchMock = vi.fn(hangingFetch);
    vi.stubGlobal('fetch', fetchMock);
    const caller = new AbortController();
    caller.abort(new DOMException('user left', 'AbortError'));

    await createTimeoutFetch({ dbMs: 5, retryMs: 5 })(REST_URL, {
      signal: caller.signal,
    }).catch(() => {});

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('관측기 초기화가 실패해도 조회를 실행한다', async () => {
    const response = new Response('[]');
    const fetchMock = vi.fn().mockResolvedValue(response);
    vi.stubGlobal('fetch', fetchMock);
    const timeoutFetch = createTimeoutFetch({
      observe() {
        throw new Error('observer unavailable');
      },
    });

    await expect(timeoutFetch(REST_URL)).resolves.toBe(response);
    expect(fetchMock).toHaveBeenCalledOnce();
  });

  it('시도별 추적 준비가 실패해도 원래 헤더와 호출 횟수를 유지한다', async () => {
    const response = new Response('[]');
    const fetchMock = vi.fn().mockResolvedValue(response);
    vi.stubGlobal('fetch', fetchMock);
    const headers = new Headers({ apikey: 'mock-key' });
    const timeoutFetch = createTimeoutFetch({
      observe: () => ({
        prepareAttempt() {
          throw new Error('trace unavailable');
        },
        report: vi.fn(),
      }),
    });
    await expect(timeoutFetch(REST_URL, { headers })).resolves.toBe(response);
    expect(fetchMock).toHaveBeenCalledOnce();
    expect(fetchMock.mock.calls[0][1].headers).toBe(headers);
  });

  it('진단 기록 실패가 재시도의 최종 응답이나 오류를 가로채지 않는다', async () => {
    const response = new Response('[]');
    const fetchError = new Error('fetch failed');
    const fetchMock = vi
      .fn()
      .mockImplementationOnce(hangingFetch)
      .mockResolvedValueOnce(response)
      .mockRejectedValueOnce(fetchError);
    vi.stubGlobal('fetch', fetchMock);
    const report = vi.fn(() => {
      throw new Error('log unavailable');
    });
    const timeoutFetch = createTimeoutFetch({
      dbMs: 5,
      retryMs: 50,
      observe: () => ({ report }),
    });

    await expect(timeoutFetch(REST_URL)).resolves.toBe(response);
    await expect(timeoutFetch(REST_URL)).rejects.toBe(fetchError);
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(report).toHaveBeenCalledTimes(2);
  });
});

// 실제 supabase-js 를 거쳐서도 재시도가 붙는지 — rpc 는 기본 POST 라 빠지고,
// 읽기 전용(STABLE) 함수는 { get: true } 로 불러 재시도를 받는다(getBadgeActivity 등).
describe('supabase.rpc 와 db-timeout 재시도', () => {
  const makeClient = async () => {
    const { createClient } = await import('@supabase/supabase-js');
    return createClient('https://x.supabase.co', 'anon-key', {
      global: { fetch: createTimeoutFetch({ dbMs: 5, retryMs: 50 }) },
      auth: { persistSession: false, autoRefreshToken: false },
    });
  };

  it('{ get: true } rpc 는 GET 으로 나가 새 연결로 한 번 더 보내진다', async () => {
    const fetchMock = vi
      .fn()
      .mockImplementationOnce(hangingFetch)
      .mockResolvedValueOnce(
        new Response('{"ok":true}', {
          status: 200,
          headers: { 'content-type': 'application/json' },
        })
      );
    vi.stubGlobal('fetch', fetchMock);

    const supabase = await makeClient();
    const { data, error } = await supabase.rpc(
      'get_public_badge_activity',
      { p_user_id: '00000000-0000-0000-0000-000000000000' },
      { get: true }
    );

    expect(error).toBeNull();
    expect(data).toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[0][1]?.method).toBe('GET');
  });

  it('기본 rpc(POST)는 다시 보내지 않고 db-timeout 에러가 된다', async () => {
    const fetchMock = vi.fn(hangingFetch);
    vi.stubGlobal('fetch', fetchMock);

    const supabase = await makeClient();
    const { error } = await supabase.rpc('get_public_badge_activity', {
      p_user_id: '00000000-0000-0000-0000-000000000000',
    });

    expect(error?.message).toContain(DB_TIMEOUT_MARKER);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

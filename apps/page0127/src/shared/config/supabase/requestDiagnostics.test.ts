import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { withSupabaseRenderDiagnostics } from './renderDiagnostics';
import {
  observeSupabaseFetch,
  withShelfBookListDiagnostics,
} from './requestDiagnostics';
import { createTimeoutFetch, DB_TIMEOUT_MARKER } from './timeout';

vi.mock('@sentry/nextjs', () => ({
  withScope: (callback: (scope: unknown) => unknown) =>
    callback({ setTag: vi.fn(), setContext: vi.fn() }),
}));

const BOOKS = 'https://mock.supabase.co/rest/v1/books?memo=private-notes';
const BADGES =
  'https://mock.supabase.co/rest/v1/rpc/get_public_badge_activity?p_user_id=private-account';
const REQUEST_ID = '019b2b51-0f22-7ec9-8511-2878caa5549c';
const diagnosticsFetch = createTimeoutFetch({
  dbMs: 50,
  retryMs: 30,
  observe: observeSupabaseFetch,
});

function hangingFetch(_input: RequestInfo | URL, init?: RequestInit) {
  const signal = init?.signal;
  return new Promise<Response>((_resolve, reject) => {
    if (signal?.aborted) return reject(signal.reason);
    signal?.addEventListener('abort', () => reject(signal.reason));
  });
}

function logs() {
  return vi.mocked(console.warn).mock.calls.map(([line]) => {
    const message = String(line);
    expect(message).toMatch(/ supabase_fetch /);
    return JSON.parse(message.slice(message.indexOf('{')));
  });
}

beforeEach(() => {
  vi.useFakeTimers({
    toFake: ['setTimeout', 'clearTimeout', 'Date', 'performance'],
  });
  vi.spyOn(console, 'warn').mockImplementation(() => {});
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('Supabase render diagnostics', () => {
  it('records timeout then recovery once, with times and the gateway ID', async () => {
    const response = new Response('[]', {
      headers: { 'sb-request-id': REQUEST_ID },
    });
    const fetchMock = vi
      .fn()
      .mockImplementationOnce(hangingFetch)
      .mockResolvedValueOnce(response);
    vi.stubGlobal('fetch', fetchMock);

    const result = withSupabaseRenderDiagnostics('/[username]', 'content', () =>
      withShelfBookListDiagnostics(() =>
        diagnosticsFetch(BOOKS, {
          headers: { authorization: 'Bearer private-token' },
        })
      )
    );
    await vi.advanceTimersByTimeAsync(50);

    expect(await result).toBe(response);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const traces = fetchMock.mock.calls.map(([, init]) => {
      expect(init.headers.get('authorization')).toBe('Bearer private-token');
      return init.headers.get('traceparent');
    });
    expect(new Set(traces).size).toBe(2);
    traces.forEach((trace, i) => {
      expect(trace).toMatch(/^00-[a-f0-9]{32}-[a-f0-9]{16}-00$/);
      expect(logs()[0].attempts[i].traceId).toBe(trace.split('-')[1]);
    });
    expect(logs()).toEqual([
      expect.objectContaining({
        requestId: expect.stringMatching(/^[0-9a-f-]{36}$/),
        route: '/[username]',
        phase: 'content',
        query: 'library_books',
        method: 'GET',
        retried: true,
        outcome: 'http_success',
        attempts: [
          expect.objectContaining({
            number: 1,
            elapsedMs: 50,
            timeoutMs: 50,
            outcome: 'timeout',
          }),
          expect.objectContaining({
            number: 2,
            elapsedMs: 0,
            timeoutMs: 30,
            status: 200,
            sbRequestId: REQUEST_ID,
          }),
        ],
      }),
    ]);
    expect(JSON.stringify(logs())).not.toMatch(
      /private-|authorization|mock\.supabase\.co/
    );
  });

  it('groups parallel terminal timeouts and keeps simultaneous renders isolated', async () => {
    vi.stubGlobal('fetch', vi.fn(hangingFetch));

    const first = withSupabaseRenderDiagnostics('/[username]', 'content', () =>
      Promise.allSettled([diagnosticsFetch(BOOKS), diagnosticsFetch(BADGES)])
    );
    const second = withSupabaseRenderDiagnostics(
      '/[username]/[bookId]',
      'page',
      () => Promise.allSettled([diagnosticsFetch(BOOKS, { method: 'HEAD' })])
    );
    await vi.advanceTimersByTimeAsync(80);

    for (const result of [...(await first), ...(await second)]) {
      expect(result).toMatchObject({
        status: 'rejected',
        reason: {
          name: 'AbortError',
          message: expect.stringContaining(DB_TIMEOUT_MARKER),
        },
      });
    }
    const grouped = logs();
    const library = grouped.filter((line) => line.route === '/[username]');
    expect(library.map((line) => line.query)).toEqual([
      'book_records',
      'badge_activity',
    ]);
    expect(library[0].requestId).toBe(library[1].requestId);
    expect(grouped[2].requestId).not.toBe(library[0].requestId);
    for (const line of grouped) {
      expect(line.outcome).toBe('timeout');
      expect(
        line.attempts.map((attempt: { elapsedMs: number }) => attempt.elapsedMs)
      ).toEqual([50, 30]);
    }
    const ids = grouped.flatMap((line) =>
      line.attempts.map((attempt: { traceId: string }) => attempt.traceId)
    );
    expect(ids).not.toContain(undefined);
    expect(new Set(ids).size).toBe(6);
    expect(JSON.stringify(grouped)).not.toContain('sbRequestId');
  });

  it.each([200, 503])(
    'logs a slow %i response and rejects arbitrary endpoint or header text',
    async (status) => {
      const fetchMock = vi.fn(
        () =>
          new Promise<Response>((resolve) =>
            setTimeout(
              () =>
                resolve(
                  new Response('[]', {
                    status,
                    headers: {
                      'sb-request-id': 'private-header-text',
                      'x-kong-proxy-latency': 'private-timing',
                      'x-kong-upstream-latency': '1234',
                    },
                  })
                ),
              2_100
            )
          )
      );
      vi.stubGlobal('fetch', fetchMock);
      const timedFetch = createTimeoutFetch({ observe: observeSupabaseFetch });
      const result = withSupabaseRenderDiagnostics(
        '/[username]',
        'metadata',
        () => timedFetch('https://mock.supabase.co/rest/v1/rpc/private-path')
      );
      await vi.advanceTimersByTimeAsync(2_100);

      expect((await result).status).toBe(status);
      expect(fetchMock).toHaveBeenCalledOnce();
      expect(logs()).toEqual([
        expect.objectContaining({
          query: 'other_rest',
          retried: false,
          outcome: status === 200 ? 'http_success' : 'http_error',
          attempts: [
            expect.objectContaining({
              elapsedMs: 2_100,
              status,
              gatewayUpstreamMs: 1234,
            }),
          ],
        }),
      ]);
      expect(JSON.stringify(logs())).not.toMatch(/private-|sbRequestId/);
    }
  );

  it.each([
    'ENOTFOUND',
    'UND_ERR_CONNECT_TIMEOUT',
    'ECONNRESET',
    'private-code',
  ])('limits error evidence to known network codes (%s)', async (code) => {
    const failure = new TypeError('private-message', {
      cause: { code, address: 'private-host' },
    });
    const fetchMock = vi.fn().mockRejectedValue(failure);
    vi.stubGlobal('fetch', fetchMock);
    await expect(
      withSupabaseRenderDiagnostics('/[username]', 'page', () =>
        diagnosticsFetch(BOOKS)
      )
    ).rejects.toBe(failure);
    expect(fetchMock).toHaveBeenCalledOnce();
    expect(logs()[0].attempts[0].networkCode).toBe(
      code === 'private-code' ? undefined : code
    );
    expect(JSON.stringify(logs())).not.toContain('private-');
  });

  it('preserves existing trace context without recording it or mutating the Request', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response(null, { status: 503 }));
    vi.stubGlobal('fetch', fetchMock);
    const input = new Request(BOOKS, {
      headers: { traceparent: 'private-trace', apikey: 'private-key' },
    });
    await withSupabaseRenderDiagnostics('/[username]', 'page', () =>
      diagnosticsFetch(input)
    );
    expect(fetchMock.mock.calls[0][1].headers.get('traceparent')).toBe(
      'private-trace'
    );
    expect(fetchMock.mock.calls[0][1].headers.get('apikey')).toBe(
      'private-key'
    );
    expect(JSON.stringify(logs())).not.toMatch(/traceId|private-/);
  });

  it('keeps auth, other endpoints and unobserved renders untouched', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response(null, { status: 503 }));
    vi.stubGlobal('fetch', fetchMock);
    await diagnosticsFetch(BOOKS);
    await withSupabaseRenderDiagnostics('/[username]', 'page', async () => {
      await diagnosticsFetch('https://mock.supabase.co/auth/v1/user');
      await diagnosticsFetch('https://mock.supabase.co/storage/v1/object');
    });
    for (const [, init] of fetchMock.mock.calls)
      expect(init.headers).toBeUndefined();
    expect(console.warn).not.toHaveBeenCalled();
  });

  it('leaves healthy traffic and caller cancellation quiet', async () => {
    const fetchMock = vi
      .fn(hangingFetch)
      .mockResolvedValueOnce(new Response('[]'));
    vi.stubGlobal('fetch', fetchMock);
    await withSupabaseRenderDiagnostics('/[username]', 'content', async () => {
      const response = await diagnosticsFetch(BOOKS);
      expect(response.ok).toBe(true);

      const controller = new AbortController();
      const pending = diagnosticsFetch(BOOKS, { signal: controller.signal });
      controller.abort();
      await expect(pending).rejects.toMatchObject({ name: 'AbortError' });
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(console.warn).not.toHaveBeenCalled();
  });
});

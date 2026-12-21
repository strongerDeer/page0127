import { once } from 'node:events';
import { createServer } from 'node:http';
import { expect, it, vi } from 'vitest';

import {
  observeSupabaseFetch,
  withSupabaseRenderContext,
} from './requestDiagnostics';
import { createTimeoutFetch } from './timeout';

// 실제 Node fetch가 보낸 식별자와 채널 이벤트를 확인한다. 외부 서비스는 사용하지 않는다.
it('matches parallel traffic and a timed-out attempt to the IDs received by the gateway', async () => {
  const received: string[] = [];
  const server = createServer((request, response) => {
    received.push(String(request.headers.traceparent).split('-')[1]);
    if (request.url === '/rest/v1/books' && received.length === 1) return;
    response.writeHead(request.url === '/rest/v1/books' ? 200 : 503, {
      'x-kong-proxy-latency': '2',
      'x-kong-upstream-latency': '17',
    });
    response.end('[]');
  });
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  try {
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const address = server.address();
    if (!address || typeof address === 'string')
      throw new Error('Missing port');
    const root = `http://127.0.0.1:${address.port}/rest/v1/`;
    const timedFetch = createTimeoutFetch({
      dbMs: 500,
      retryMs: 1000,
      observe: observeSupabaseFetch,
    });
    await withSupabaseRenderContext(
      {
        route: '/[username]',
        phase: 'page',
        requestId: crypto.randomUUID(),
        renderStartedAt: new Date().toISOString(),
      },
      async () => {
        const first = once(server, 'request');
        const books = timedFetch(root + 'books');
        await first;
        const response = await timedFetch(root + 'profiles');
        expect(response.status).toBe(503);
        expect(await (await books).text()).toBe('[]');
      }
    );
    expect(received).toHaveLength(3);
    expect(new Set(received).size).toBe(3);
    const lines = warn.mock.calls.map(([line]) =>
      JSON.parse(line.slice(line.indexOf('{')))
    );
    expect(lines).toHaveLength(2);
    const books = lines.find((line) => line.query === 'book_records');
    const profile = lines.find((line) => line.query === 'profile');
    expect(profile.attempts[0].traceId).toBe(received[1]);
    expect(books.attempts[0]).toMatchObject({
      traceId: received[0],
      outcome: 'timeout',
      createdMs: expect.any(Number),
      sendHeadersMs: expect.any(Number),
      sentMs: expect.any(Number),
    });
    expect(books.attempts[0]).not.toHaveProperty('headersMs');
    expect(books.attempts[1]).toMatchObject({
      traceId: received[2],
      outcome: 'http_success',
      headersMs: expect.any(Number),
      gatewayProxyMs: 2,
      gatewayUpstreamMs: 17,
    });
  } finally {
    server.close();
    server.closeAllConnections();
    warn.mockRestore();
  }
});

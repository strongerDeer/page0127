import { DB_TIMEOUT_MARKER, getFetchMethod } from './timeout';
import { prepareTransportAttempt } from './transportDiagnostics';

import type { ObserveSupabaseFetch, SupabaseFetchAttempt } from './timeout';

export type SupabaseRenderContext = {
  requestId: string;
  renderStartedAt: string;
  route: '/[username]' | '/[username]/[bookId]' | '/blog/[slug]';
  phase: 'metadata' | 'page' | 'content' | 'build';
};

// Storybook은 일부 서버 모듈의 의존성을 브라우저에서도 평가한다.
// Node 내장 모듈은 실제 Node 런타임에서만 읽는다.
const asyncHooks =
  typeof process === 'undefined'
    ? undefined
    : process.getBuiltinModule?.('node:async_hooks');
const context =
  asyncHooks &&
  new asyncHooks.AsyncLocalStorage<
    SupabaseRenderContext & {
      shelfBookList?: boolean;
    }
  >();

export const supabaseDeployment = context
  ? {
      release:
        process.env.PAGE0127_BUILD_SHA || process.env.VERCEL_GIT_COMMIT_SHA,
      deploymentId: process.env.VERCEL_DEPLOYMENT_ID,
    }
  : {};

export function withSupabaseRenderContext<T>(
  renderContext: SupabaseRenderContext,
  render: () => T
): T {
  return context ? context.run(renderContext, render) : render();
}

export function withShelfBookListDiagnostics<T>(read: () => T): T {
  const active = context?.getStore();
  return context && active
    ? context.run({ ...active, shelfBookList: true }, read)
    : read();
}

const SLOW_FETCH_MS = 2_000;
const REST_PREFIX = '/rest/v1/';
const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const METHODS = ['GET', 'HEAD', 'POST', 'PATCH', 'PUT', 'DELETE'];

const QUERY_KINDS = new Map([
  ['profiles', 'profile'],
  ['stories', 'published_story'],
  ['books', 'book_records'],
  ['global_books', 'book_catalog'],
  ['book_quotes', 'saved_quotes'],
  ['sentence_draws', 'sentence_draws'],
  ['reading_goals', 'reading_goals'],
  ['taste_analyses', 'taste_analysis'],
  ['follows', 'follows'],
  ['rpc/get_public_badge_activity', 'badge_activity'],
  ['rpc/get_public_taste_history', 'taste_history'],
  ['rpc/get_follow_counts', 'follow_counts'],
  ['rpc/has_daily_sentences', 'daily_sentence_pool'],
  ['rpc/get_official_recommendation_snapshot', 'official_recommendations'],
]);

function reportable(attempt: SupabaseFetchAttempt): boolean {
  if (attempt.outcome === 'cancelled') return false;
  if (attempt.outcome !== 'response') return true;
  return (
    attempt.elapsedMs >= SLOW_FETCH_MS ||
    attempt.response.status === 429 ||
    attempt.response.status >= 500
  );
}

function latency(response: Response, name: string) {
  const value = response.headers.get(name);
  return value && /^\d{1,7}$/.test(value) ? Number(value) : undefined;
}

function serializeAttempt(attempt: SupabaseFetchAttempt, index: number) {
  const timing = {
    ...attempt.transport,
    number: index + 1,
    startedAt: new Date(attempt.startedAt).toISOString(),
    elapsedMs: attempt.elapsedMs,
    timeoutMs: attempt.timeoutMs,
  };
  if (attempt.outcome !== 'response') {
    return { ...timing, outcome: attempt.outcome };
  }

  const requestId = attempt.response.headers.get('sb-request-id');
  return {
    ...timing,
    outcome: attempt.response.ok ? 'http_success' : 'http_error',
    status: attempt.response.status,
    gatewayProxyMs: latency(attempt.response, 'x-kong-proxy-latency'),
    gatewayUpstreamMs: latency(attempt.response, 'x-kong-upstream-latency'),
    sbRequestId: requestId && UUID.test(requestId) ? requestId : undefined,
  };
}

export const observeSupabaseFetch: ObserveSupabaseFetch = (input, init) => {
  const active = context?.getStore();
  if (!active) return;

  const url =
    typeof input === 'string'
      ? input
      : input instanceof URL
        ? input.href
        : input.url;
  const path = URL.parse(url)?.pathname;
  if (!path?.startsWith(REST_PREFIX)) return;

  return {
    prepareAttempt: prepareTransportAttempt,
    report(attempts) {
      if (!attempts.some(reportable)) return;

      const endpoint = path.slice(REST_PREFIX.length);
      const query =
        active.shelfBookList && endpoint === 'books'
          ? 'library_books'
          : (QUERY_KINDS.get(endpoint) ?? 'other_rest');
      const rawMethod = getFetchMethod(input, init);
      const method = METHODS.includes(rawMethod) ? rawMethod : 'OTHER';
      const details = attempts.map(serializeAttempt);
      const last = details.at(-1)!;
      const marker = attempts.some((attempt) => attempt.outcome === 'timeout')
        ? DB_TIMEOUT_MARKER
        : '[supabase]';
      // 경고 한 줄만 남긴다. 기존 호출부의 console.error가 Sentry 이슈를 만든다.
      console.warn(
        `${marker} supabase_fetch ${JSON.stringify({
          requestId: active.requestId,
          route: active.route,
          phase: active.phase,
          renderStartedAt: active.renderStartedAt,
          ...supabaseDeployment,
          query,
          method,
          retried: details.length > 1,
          outcome: last.outcome,
          attempts: details,
        })}`
      );
    },
  };
};

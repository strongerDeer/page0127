import { cache } from 'react';

import * as Sentry from '@sentry/nextjs';
import { AsyncLocalStorage } from 'node:async_hooks';
import { randomUUID } from 'node:crypto';

import { DB_TIMEOUT_MARKER, getFetchMethod } from './timeout';

import type { ObserveSupabaseFetch, SupabaseFetchAttempt } from './timeout';

type Route = '/[username]' | '/[username]/[bookId]';
type Phase = 'metadata' | 'page' | 'content';

// React 캐시는 요청 단위다. Suspense 안에서 별도로 실행되는 컴포넌트도 이 값을 읽는다.
const getRender = cache(() => ({
  id: randomUUID(),
  startedAt: new Date().toISOString(),
}));

const context = new AsyncLocalStorage<{
  request: ReturnType<typeof getRender>;
  route: Route;
  phase: Phase;
  shelfBookList?: boolean;
}>();

const release =
  process.env.PAGE0127_BUILD_SHA || process.env.VERCEL_GIT_COMMIT_SHA;
const deploymentId = process.env.VERCEL_DEPLOYMENT_ID;

export function withSupabaseRenderDiagnostics<T>(
  route: Route,
  phase: Phase,
  render: () => T
): T {
  const request = getRender();

  return Sentry.withScope((scope) => {
    scope.setTag('supabase_render_id', request.id);
    scope.setContext('supabase_render', {
      requestId: request.id,
      renderStartedAt: request.startedAt,
      route,
      phase,
      release,
      deploymentId,
    });
    return context.run({ request, route, phase }, render);
  });
}

export function withShelfBookListDiagnostics<T>(read: () => T): T {
  const active = context.getStore();
  return active
    ? context.run({ ...active, shelfBookList: true }, read)
    : read();
}

const SLOW_FETCH_MS = 2_000;
const REST_PREFIX = '/rest/v1/';
const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

const QUERY_KINDS = new Map([
  ['profiles', 'profile'],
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

function serializeAttempt(attempt: SupabaseFetchAttempt, index: number) {
  const timing = {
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
    sbRequestId: requestId && UUID.test(requestId) ? requestId : undefined,
  };
}

export const observeSupabaseFetch: ObserveSupabaseFetch = (input, init) => {
  const active = context.getStore();
  if (!active) return;

  const url =
    typeof input === 'string'
      ? input
      : input instanceof URL
        ? input.href
        : input.url;
  const path = URL.parse(url)?.pathname;
  if (!path?.startsWith(REST_PREFIX)) return;

  const endpoint = path.slice(REST_PREFIX.length);
  const query =
    active.shelfBookList && endpoint === 'books'
      ? 'library_books'
      : (QUERY_KINDS.get(endpoint) ?? 'other_rest');
  const rawMethod = getFetchMethod(input, init);
  const method = ['GET', 'HEAD', 'POST', 'PATCH', 'PUT', 'DELETE'].includes(
    rawMethod
  )
    ? rawMethod
    : 'OTHER';

  return (attempts) => {
    if (!attempts.some(reportable)) return;

    const details = attempts.map(serializeAttempt);
    const last = details.at(-1)!;
    const marker = attempts.some((attempt) => attempt.outcome === 'timeout')
      ? DB_TIMEOUT_MARKER
      : '[supabase]';
    // 경고 한 줄만 남긴다. 기존 호출부의 console.error가 Sentry 이슈를 만든다.
    console.warn(
      `${marker} supabase_fetch ${JSON.stringify({
        requestId: active.request.id,
        route: active.route,
        phase: active.phase,
        renderStartedAt: active.request.startedAt,
        release,
        deploymentId,
        query,
        method,
        retried: details.length > 1,
        outcome: last.outcome,
        attempts: details,
      })}`
    );
  };
};

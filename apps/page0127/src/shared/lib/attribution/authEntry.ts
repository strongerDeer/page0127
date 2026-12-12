import { toSafeRedirect } from '@/shared/lib/auth/safeRedirect';

import type { CtaLocation } from '@/shared/lib/analytics/trackEvent';

export const AUTH_ENTRY_PARAM = 'auth_entry';
export const AUTH_ENTRY_COOKIE = 'p27_auth_entry';
export const AUTH_ENTRY_MAX_AGE = 24 * 60 * 60;

const SOURCES = [
  'official_library_sticky',
  'sentence_join',
  'typing_progress_login',
  'typing_rank_login',
] as const satisfies readonly CtaLocation[];

type AuthEntrySource = (typeof SOURCES)[number];
export type AuthEntry = { source: AuthEntrySource; pagePath: string };
export type AuthEntryCompletion = 'existing_login' | 'signup_completed';

export const resolveAuthEntry = (
  source: unknown,
  next: unknown
): AuthEntry | null => {
  const matched = SOURCES.find((value) => value === source);
  if (!matched) return null;
  if (matched === 'official_library_sticky') {
    return { source: matched, pagePath: '/page0127' };
  }

  const safeNext = typeof next === 'string' ? toSafeRedirect(next) : null;
  const path =
    safeNext && new URL(safeNext, 'https://internal.invalid').pathname;
  if (matched === 'sentence_join') {
    return path === '/sentence' ? { source: matched, pagePath: path } : null;
  }
  if (path === '/typing/little-prince' || path === '/typing/christmas-carol') {
    return { source: matched, pagePath: path };
  }
  return null;
};

export const withAuthEntry = (
  href: string,
  source: AuthEntrySource
): string => {
  const url = new URL(href, 'https://internal.invalid');
  if (url.origin !== 'https://internal.invalid' || url.pathname !== '/login')
    return href;
  url.searchParams.set(AUTH_ENTRY_PARAM, source);
  return `${url.pathname}${url.search}${url.hash}`;
};

export const encodePendingAuthEntry = (
  userId: string,
  entry: AuthEntry
): string => encodeURIComponent(JSON.stringify({ userId, ...entry }));

export const readPendingAuthEntry = (
  encoded: string | undefined,
  userId: string
): AuthEntry | null => {
  if (!encoded || encoded.length > 512) return null;
  try {
    const cookie = JSON.parse(decodeURIComponent(encoded)) as {
      userId?: unknown;
      source?: unknown;
      pagePath?: unknown;
    } | null;
    if (cookie?.userId !== userId) return null;
    const entry = resolveAuthEntry(cookie.source, cookie.pagePath);
    return entry && entry.pagePath === cookie.pagePath ? entry : null;
  } catch {
    return null;
  }
};

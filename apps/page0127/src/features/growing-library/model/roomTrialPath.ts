import { toSafeRedirect } from '@/shared/lib/auth/safeRedirect';

export const ROOM_TRIAL_PATH = '/library/try';

export const isRoomTrialIsbn = (value: unknown): value is string =>
  typeof value === 'string' && /^[\w:-]{1,80}$/.test(value);

export const roomTrialPath = (params: Record<string, string> = {}) => {
  const query = new URLSearchParams(params).toString();
  return query ? `${ROOM_TRIAL_PATH}?${query}` : ROOM_TRIAL_PATH;
};

/** Auth cancellation returns to the same public edition without a save intent. */
export const roomTrialReturnPath = (next: string | null | undefined) => {
  const safe = toSafeRedirect(next);
  if (!safe) return null;
  const url = new URL(safe, 'https://internal.invalid');
  if (url.pathname !== ROOM_TRIAL_PATH) return null;
  const book = url.searchParams.get('book');
  return roomTrialPath(isRoomTrialIsbn(book) ? { book } : {});
};

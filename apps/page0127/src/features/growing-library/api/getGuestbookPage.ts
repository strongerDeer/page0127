import { quotePostgrestValue } from '@/shared/lib/postgrestFilter';

import { toDisplayName } from '@/entities/profile/model/displayName';

import { GUESTBOOK_PAGE_SIZE } from '../model/guestbook';
import { seoulMonth } from '../model/season';
import { seoulYear } from '../model/shareCard';

import type {
  GuestbookCursor,
  GuestbookEntry,
  GuestbookPage,
} from '../model/guestbook';
import type { createClient } from '@/shared/config/supabase/server';

import 'server-only';

type Client = Awaited<ReturnType<typeof createClient>>;
type NoteRow = {
  id: string;
  body: string;
  created_at: string;
  is_public: boolean;
  window_slot: number | null;
  author: { username: string | null; nickname: string | null } | null;
};

const columns =
  'id,body,created_at,is_public,window_slot,author:profiles!library_guestbook_entries_author_id_fkey(username,nickname)';

const toEntry = (row: NoteRow): GuestbookEntry => {
  const date = new Date(row.created_at);
  return {
    id: row.id,
    name: row.author ? toDisplayName(row.author) : '방문자',
    text: row.body,
    isPublic: row.is_public,
    createdAt: row.created_at,
    month: seoulMonth(date),
    year: seoulYear(date),
    windowSlot: row.window_slot,
    attached: row.window_slot !== null,
  };
};

export const getGuestbookWindow = async (client: Client, roomId: string) => {
  const { data, error } = await client
    .from('library_guestbook_entries')
    .select(columns)
    .eq('room_owner_id', roomId)
    .eq('is_public', true)
    .not('window_slot', 'is', null)
    .order('window_slot')
    .returns<NoteRow[]>();

  return error ? null : data.map(toEntry);
};

export const getGuestbookPage = async (
  client: Client,
  roomId: string,
  before?: GuestbookCursor
): Promise<GuestbookPage | null> => {
  const query = client
    .from('library_guestbook_entries')
    .select(columns)
    .eq('room_owner_id', roomId)
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .limit(GUESTBOOK_PAGE_SIZE + 1);

  if (before) {
    const time = quotePostgrestValue(before.createdAt);
    query.or(
      `created_at.lt.${time},and(created_at.eq.${time},id.lt.${before.id})`
    );
  }

  const [page, window] = await Promise.all([
    query.returns<NoteRow[]>(),
    getGuestbookWindow(client, roomId),
  ]);

  if (page.error || !window) return null;

  const entries = page.data.slice(0, GUESTBOOK_PAGE_SIZE).map(toEntry);
  const last = entries.at(-1);
  return {
    entries,
    window,
    next:
      page.data.length > GUESTBOOK_PAGE_SIZE && last
        ? { id: last.id, createdAt: last.createdAt }
        : null,
  };
};

export const getGuestbookEntry = async (client: Client, id: string) => {
  const { data, error } = await client
    .from('library_guestbook_entries')
    .select(columns)
    .eq('id', id)
    .maybeSingle<NoteRow>();
  return !error && data ? toEntry(data) : null;
};

export const getGuestbookUnreadCount = async (
  client: Client,
  ownerId: string
) => {
  const { count, error } = await client
    .from('library_guestbook_unread')
    .select('entry_id', { count: 'exact', head: true })
    .eq('room_owner_id', ownerId);
  return error ? null : count;
};

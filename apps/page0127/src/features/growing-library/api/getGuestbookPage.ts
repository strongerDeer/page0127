import { createAdminClient } from '@/shared/config/supabase/admin';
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
  author_id: string | null;
  created_at: string;
  is_public: boolean;
  window_slot: number | null;
  author: { username: string | null; nickname: string | null } | null;
};

const columns =
  'id,body,author_id,created_at,is_public,window_slot,author:profiles!library_guestbook_entries_author_id_fkey(username,nickname)';

const toEntry = (row: NoteRow, viewerId: string | null): GuestbookEntry => {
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
    ownedByViewer: viewerId !== null && row.author_id === viewerId,
  };
};

// Only callers that verified access to the room may read notes through this client.
/** 비로그인(viewerId=null)은 공개 쪽지만, 회원은 공개 + 자기가 쓴 것 + 자기 방에 온 것. */
const visibleTo = (viewerId: string | null) => {
  if (viewerId === null) return 'is_public.eq.true';
  const id = quotePostgrestValue(viewerId);
  return `is_public.eq.true,author_id.eq.${id},room_owner_id.eq.${id}`;
};

export const getGuestbookWindow = async (roomId: string, viewerId: string | null) => {
  const { data, error } = await createAdminClient()
    .from('library_guestbook_entries')
    .select(columns)
    .eq('is_hidden', false)
    .eq('room_owner_id', roomId)
    .eq('is_public', true)
    .not('window_slot', 'is', null)
    .order('window_slot')
    .returns<NoteRow[]>();

  return error ? null : data.map((row) => toEntry(row, viewerId));
};

export const getGuestbookPage = async (
  roomId: string,
  viewerId: string | null,
  before?: GuestbookCursor
): Promise<GuestbookPage | null> => {
  const query = createAdminClient()
    .from('library_guestbook_entries')
    .select(columns)
    .eq('is_hidden', false)
    .eq('room_owner_id', roomId)
    .order('created_at', { ascending: false })
    .order('id', { ascending: false })
    .limit(GUESTBOOK_PAGE_SIZE + 1);

  if (before) {
    const time = quotePostgrestValue(before.createdAt);
    query.or(
      `and(or(${visibleTo(viewerId)}),or(created_at.lt.${time},and(created_at.eq.${time},id.lt.${before.id})))`
    );
  } else {
    query.or(visibleTo(viewerId));
  }

  const [page, window] = await Promise.all([
    query.returns<NoteRow[]>(),
    getGuestbookWindow(roomId, viewerId),
  ]);

  if (page.error || !window) return null;

  const entries = page.data.slice(0, GUESTBOOK_PAGE_SIZE).map((row) => toEntry(row, viewerId));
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

export const getGuestbookEntry = async (
  id: string,
  viewerId: string
) => {
  const { data, error } = await createAdminClient()
    .from('library_guestbook_entries')
    .select(columns)
    .eq('is_hidden', false)
    .eq('id', id)
    .or(visibleTo(viewerId))
    .maybeSingle<NoteRow>();
  return !error && data ? toEntry(data, viewerId) : null;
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

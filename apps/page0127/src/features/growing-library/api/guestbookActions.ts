'use server';

import { createAdminClient } from '@/shared/config/supabase/admin';
import { createClient } from '@/shared/config/supabase/server';
import {
  DEMO_READ_ONLY_MESSAGE,
  isDemoUser,
} from '@/shared/lib/demo/demoAccount';

import {
  isReportReason,
  REASON_REQUIRING_DETAIL,
  REPORT_DETAIL_MAX_LENGTH,
} from '@/entities/report/model/reasons';

import {
  GUESTBOOK_LIMIT_PER_DAY,
  GUESTBOOK_LIMIT_PER_ROOM,
  GUESTBOOK_MAX_LENGTH,
} from '../model/guestbook';
import {
  getGuestbookEntry,
  getGuestbookPage,
  getGuestbookUnreadCount,
  getGuestbookWindow,
} from './getGuestbookPage';
import {
  canAccessGrowingLibrary,
  canViewGrowingLibrary,
  ROOM_ACCESS_MESSAGE,
} from './roomAccess';

import type {
  GuestbookCursor,
  GuestbookEntry,
  GuestbookPage,
} from '../model/guestbook';

const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const isUuid = (value: unknown): value is string =>
  typeof value === 'string' && uuid.test(value);

const failed = (message: string) => ({ ok: false as const, message });
const readFailed = '방명록을 불러오지 못했어요. 다시 시도해 주세요.';
const mutationReadFailed =
  '변경은 저장됐어요. 방명록을 다시 열면 확인할 수 있어요.';

type MutationResult =
  | { ok: true; page: GuestbookPage; entry: GuestbookEntry }
  | ReturnType<typeof failed>;

export const refreshOwnRoomGuestbookAction = async () => {
  const client = await createClient();
  const {
    data: { user },
  } = await client.auth.getUser();
  if (!user || !(await canAccessGrowingLibrary(user)) || isDemoUser(user))
    return null;
  const [unreadCount, window] = await Promise.all([
    getGuestbookUnreadCount(client, user.id),
    getGuestbookWindow(user.id, user.id),
  ]);
  return { unreadCount, window };
};

export const loadGuestbookAction = async (
  roomId: unknown,
  before?: GuestbookCursor
) => {
  if (!isUuid(roomId)) return failed(readFailed);
  if (
    before !== undefined &&
    (!before ||
      !isUuid(before.id) ||
      typeof before.createdAt !== 'string' ||
      before.createdAt.length > 32 ||
      !Number.isFinite(Date.parse(before.createdAt)))
  ) {
    return failed(readFailed);
  }

  const client = await createClient();
  const {
    data: { user },
  } = await client.auth.getUser();
  const access = await client.rpc('can_view_library', { p_owner: roomId });
  if (access.error || access.data !== true) return failed(readFailed);
  // 공개하면 비로그인도 남의 방 공개 쪽지는 읽는다(/아이디/room). 잠겨 있으면 관리자만.
  if (!user || !(await canAccessGrowingLibrary(user))) {
    if (!(await canViewGrowingLibrary(user))) return failed(ROOM_ACCESS_MESSAGE);
    const page = await getGuestbookPage(roomId, null, before);
    return page
      ? { ok: true as const, page, unreadCount: null }
      : failed(readFailed);
  }

  const isOpeningOwnGuestbook =
    roomId === user.id && !isDemoUser(user) && before === undefined;
  // Keep the IDs from before the page loads so a newer delivery stays unread.
  const unread = isOpeningOwnGuestbook
    ? await client.rpc('get_unread_library_guestbook_entries')
    : null;
  const page = await getGuestbookPage(roomId, user.id, before);
  if (!page) return failed(readFailed);

  const unreadIds = unread && !unread.error ? (unread.data as string[]) : null;
  if (unreadIds?.length) {
    await client.rpc('acknowledge_library_guestbook_entries', {
      p_entry_ids: unreadIds,
    });
  }
  const unreadCount = isOpeningOwnGuestbook
    ? await getGuestbookUnreadCount(client, roomId)
    : null;
  return { ok: true as const, page, unreadCount };
};

export const leaveGuestbookNoteAction = async (
  roomId: unknown,
  entryId: unknown,
  input: unknown,
  isPublic: unknown
): Promise<MutationResult> => {
  const text = typeof input === 'string' ? input.trim() : '';
  if (
    !isUuid(roomId) ||
    !isUuid(entryId) ||
    !text ||
    Array.from(text).length > GUESTBOOK_MAX_LENGTH
  ) {
    return failed(`쪽지를 1~${GUESTBOOK_MAX_LENGTH}자로 남겨 주세요.`);
  }
  if (typeof isPublic !== 'boolean')
    return failed('쪽지의 공개 범위를 골라 주세요.');

  const client = await createClient();
  const {
    data: { user },
  } = await client.auth.getUser();
  if (!user) return failed('로그인하면 쪽지를 남길 수 있어요.');
  if (!(await canAccessGrowingLibrary(user)))
    return failed(ROOM_ACCESS_MESSAGE);
  if (isDemoUser(user)) return failed(DEMO_READ_ONLY_MESSAGE);
  if (roomId === user.id)
    return failed('다른 사람의 서재에 쪽지를 남길 수 있어요.');
  const access = await client.rpc('can_view_library', { p_owner: roomId });
  if (access.error || access.data !== true) return failed(readFailed);

  const { error } = await createAdminClient().rpc('submit_library_guestbook_note', {
    p_author_id: user.id,
    p_room_owner_id: roomId,
    p_entry_id: entryId,
    p_body: text,
    p_is_public: isPublic,
  });
  if (error?.message === 'GUESTBOOK_AUTHOR_LIMIT') {
    return failed(`24시간 동안 쪽지를 최대 ${GUESTBOOK_LIMIT_PER_DAY}건 남길 수 있어요.`);
  }
  if (error?.message === 'GUESTBOOK_ROOM_LIMIT') {
    return failed(`같은 서재에는 24시간 동안 쪽지를 최대 ${GUESTBOOK_LIMIT_PER_ROOM}건 남길 수 있어요.`);
  }
  if (error) return failed('쪽지를 저장하지 못했어요. 다시 시도해 주세요.');

  const [page, entry] = await Promise.all([
    getGuestbookPage(roomId, user.id),
    getGuestbookEntry(entryId, user.id),
  ]);
  return page && entry ? { ok: true, page, entry } : failed(mutationReadFailed);
};

export const setGuestbookWindowNoteAction = async (
  entryId: unknown,
  attached: unknown
): Promise<MutationResult> => {
  if (!isUuid(entryId) || typeof attached !== 'boolean')
    return failed('쪽지를 다시 선택해 주세요.');

  const client = await createClient();
  const {
    data: { user },
  } = await client.auth.getUser();
  if (!user) return failed('다시 로그인해 주세요.');
  if (!(await canAccessGrowingLibrary(user)))
    return failed(ROOM_ACCESS_MESSAGE);
  if (isDemoUser(user)) return failed(DEMO_READ_ONLY_MESSAGE);

  const { error } = await createAdminClient().rpc('update_library_guestbook_window_note', {
    p_owner_id: user.id,
    p_entry_id: entryId,
    p_attached: attached,
  });
  if (error?.message === 'GUESTBOOK_PRIVATE_NOTE') {
    return failed('공개 쪽지만 보드에 붙일 수 있어요.');
  }
  if (error?.code === '42501')
    return failed('서재 주인만 보드에 붙인 쪽지를 바꿀 수 있어요.');
  if (error) return failed('쪽지 위치를 바꾸지 못했어요. 다시 시도해 주세요.');

  const [page, entry] = await Promise.all([
    getGuestbookPage(user.id, user.id),
    getGuestbookEntry(entryId, user.id),
  ]);
  return page && entry ? { ok: true, page, entry } : failed(mutationReadFailed);
};

export const reportGuestbookNoteAction = async (
  entryId: unknown,
  reason: unknown,
  input: unknown
) => {
  if (!isUuid(entryId)) return failed('신고할 쪽지를 다시 선택해 주세요.');
  if (!isReportReason(reason)) return failed('신고 사유를 골라 주세요.');
  const detail =
    typeof input === 'string' ? input.trim().slice(0, REPORT_DETAIL_MAX_LENGTH) : '';
  if (reason === REASON_REQUIRING_DETAIL && !detail)
    return failed('어떤 점이 문제인지 적어 주세요.');

  const client = await createClient();
  const {
    data: { user },
  } = await client.auth.getUser();
  if (!user) return failed('로그인하면 쪽지를 신고할 수 있어요.');
  if (!(await canAccessGrowingLibrary(user))) return failed(ROOM_ACCESS_MESSAGE);
  if (isDemoUser(user)) return failed(DEMO_READ_ONLY_MESSAGE);

  const { data, error } = await createAdminClient().rpc('report_library_guestbook_note', {
    p_reporter_id: user.id,
    p_entry_id: entryId,
    p_reason: reason,
    p_detail: detail || null,
  });
  if (error?.code === '42501') return failed('신고할 수 없는 쪽지예요.');
  if (error) return failed('신고를 접수하지 못했어요. 다시 시도해 주세요.');
  return { ok: true as const, alreadyReported: data === false };
};

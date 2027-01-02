import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  leaveGuestbookNoteAction,
  loadGuestbookAction,
  reportGuestbookNoteAction,
} from './guestbookActions';

const mocks = vi.hoisted(() => ({
  user: vi.fn(),
  rpc: vi.fn(),
  accessRpc: vi.fn(),
  admin: vi.fn(),
  page: vi.fn(),
}));

vi.mock('@/shared/config/supabase/server', () => ({
  createClient: async () => ({ auth: { getUser: mocks.user }, rpc: mocks.accessRpc }),
}));
vi.mock('@/shared/config/supabase/admin', () => ({ createAdminClient: mocks.admin }));
vi.mock('@/shared/lib/demo/demoAccount', () => ({
  DEMO_READ_ONLY_MESSAGE: '체험 계정은 읽기 전용이에요.',
  isDemoUser: (user: { demo?: boolean }) => Boolean(user.demo),
}));
vi.mock('server-only', () => ({}));
// 공개 스위치는 테스트마다 정한다 — 실제 값(roomAccess.ts)과 상관없이 열림·잠김을 모두 검사한다.
const access = vi.hoisted(() => ({ open: false }));
vi.mock('./roomAccess', async (importOriginal) => {
  const actual = await importOriginal<typeof import('./roomAccess')>();
  return {
    ...actual,
    canAccessGrowingLibrary: async (viewer: Parameters<typeof actual.growingLibraryAccess>[0]) =>
      actual.growingLibraryAccess(viewer, access.open).use,
    canViewGrowingLibrary: async (viewer: Parameters<typeof actual.growingLibraryAccess>[0]) =>
      actual.growingLibraryAccess(viewer, access.open).view,
  };
});
vi.mock('./getGuestbookPage', () => ({
  getGuestbookEntry: vi.fn(),
  getGuestbookPage: mocks.page,
  getGuestbookUnreadCount: vi.fn(),
  getGuestbookWindow: vi.fn(),
}));

const viewer = '00000000-0000-0000-0000-000000000001';
const room = '00000000-0000-0000-0000-000000000002';
const note = '00000000-0000-0000-0000-000000000003';

beforeEach(() => {
  vi.resetAllMocks();
  access.open = false;
  mocks.admin.mockReturnValue({ rpc: mocks.rpc });
  mocks.accessRpc.mockResolvedValue({ data: true, error: null });
  vi.stubEnv('ADMIN_EMAILS', 'admin@example.test');
  mocks.user.mockResolvedValue({ data: { user: { id: viewer, email: 'admin@example.test' } } });
});

describe('방명록 서버 액션', () => {
  it('잠겨 있으면 비로그인은 읽지도, 쓰거나 신고하지도 못한다', async () => {
    mocks.user.mockResolvedValue({ data: { user: null } });
    expect((await loadGuestbookAction(room)).ok).toBe(false);
    expect(mocks.page).not.toHaveBeenCalled();
    expect((await leaveGuestbookNoteAction(room, note, '쪽지', true)).ok).toBe(false);
    expect((await reportGuestbookNoteAction(note, 'spam', null)).ok).toBe(false);
    expect(mocks.admin).not.toHaveBeenCalled();
  });

  it('잠겨 있으면 관리자가 아닌 회원은 쪽지를 남기지 못한다', async () => {
    mocks.user.mockResolvedValue({ data: { user: { id: viewer, email: 'member@example.test' } } });
    expect((await leaveGuestbookNoteAction(room, note, '쪽지', true)).ok).toBe(false);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it('열리면 비로그인은 공개 쪽지만 읽고, 쓰거나 신고하지는 못한다', async () => {
    access.open = true;
    mocks.user.mockResolvedValue({ data: { user: null } });
    mocks.page.mockResolvedValue({ entries: [], nextCursor: null });
    expect(await loadGuestbookAction(room)).toEqual({
      ok: true,
      page: { entries: [], nextCursor: null },
      unreadCount: null,
    });
    // 보는 사람이 없으니(null) 비공개 쪽지는 DB 쪽에서 걸러진다
    expect(mocks.page).toHaveBeenCalledWith(room, null, undefined);
    expect((await leaveGuestbookNoteAction(room, note, '쪽지', true)).ok).toBe(false);
    expect((await reportGuestbookNoteAction(note, 'spam', null)).ok).toBe(false);
    expect(mocks.admin).not.toHaveBeenCalled();
  });

  it('열리면 관리자가 아닌 회원도 쪽지를 남긴다', async () => {
    access.open = true;
    mocks.user.mockResolvedValue({ data: { user: { id: viewer, email: 'member@example.test' } } });
    mocks.rpc.mockResolvedValue({ error: null });
    await leaveGuestbookNoteAction(room, note, '쪽지', true);
    // 문지기를 통과해 DB 저장까지 간다
    expect(mocks.rpc).toHaveBeenCalledWith(
      'submit_library_guestbook_note',
      expect.objectContaining({ p_author_id: viewer, p_room_owner_id: room })
    );
  });

  it('서비스가 열려 있어도 비공개 서재 접근이 거절되면 쪽지를 읽거나 저장하지 않는다', async () => {
    access.open = true;
    mocks.accessRpc.mockResolvedValue({ data: false, error: null });
    expect((await loadGuestbookAction(room)).ok).toBe(false);
    expect((await leaveGuestbookNoteAction(room, note, '쪽지', true)).ok).toBe(false);
    expect(mocks.page).not.toHaveBeenCalled();
    expect(mocks.admin).not.toHaveBeenCalled();
  });

  it('익명 세션과 체험 계정은 관리자 DB 호출 전에 거절한다', async () => {
    mocks.user.mockResolvedValue({ data: { user: { id: viewer, is_anonymous: true } } });
    expect((await leaveGuestbookNoteAction(room, note, '쪽지', true)).ok).toBe(false);
    expect((await reportGuestbookNoteAction(note, 'spam', null)).ok).toBe(false);
    mocks.user.mockResolvedValue({ data: { user: { id: viewer, demo: true } } });
    expect((await leaveGuestbookNoteAction(room, note, '쪽지', true)).ok).toBe(false);
    expect((await reportGuestbookNoteAction(note, 'spam', null)).ok).toBe(false);
    expect(mocks.admin).not.toHaveBeenCalled();
  });

  it.each([
    ['GUESTBOOK_AUTHOR_LIMIT', '최대 5건'],
    ['GUESTBOOK_ROOM_LIMIT', '최대 2건'],
  ])('DB 작성 한도 %s를 안내한다', async (code, message) => {
    mocks.rpc.mockResolvedValue({ error: { message: code } });
    expect(await leaveGuestbookNoteAction(room, note, ' 쪽지 ', false)).toEqual({
      ok: false,
      message: expect.stringContaining(message),
    });
    expect(mocks.rpc).toHaveBeenCalledWith('submit_library_guestbook_note', {
      p_author_id: viewer,
      p_room_owner_id: room,
      p_entry_id: note,
      p_body: '쪽지',
      p_is_public: false,
    });
  });

  it('설명 없는 기타 신고는 거절하고 중복 신고를 접수된 상태로 처리한다', async () => {
    expect((await reportGuestbookNoteAction(note, 'other', ' ')).ok).toBe(false);
    expect(mocks.admin).not.toHaveBeenCalled();
    mocks.rpc.mockResolvedValue({ error: null, data: false });
    expect(await reportGuestbookNoteAction(note, 'spam', null)).toEqual({
      ok: true,
      alreadyReported: true,
    });
    expect(mocks.rpc).toHaveBeenCalledWith('report_library_guestbook_note', {
      p_reporter_id: viewer,
      p_entry_id: note,
      p_reason: 'spam',
      p_detail: null,
    });
  });
});

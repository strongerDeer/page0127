import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  leaveGuestbookNoteAction,
  loadGuestbookAction,
  reportGuestbookNoteAction,
} from './guestbookActions';

const mocks = vi.hoisted(() => ({
  user: vi.fn(),
  rpc: vi.fn(),
  admin: vi.fn(),
  page: vi.fn(),
}));

vi.mock('@/shared/config/supabase/server', () => ({
  createClient: async () => ({ auth: { getUser: mocks.user } }),
}));
vi.mock('@/shared/config/supabase/admin', () => ({ createAdminClient: mocks.admin }));
vi.mock('@/shared/lib/demo/demoAccount', () => ({
  DEMO_READ_ONLY_MESSAGE: '체험 계정은 읽기 전용이에요.',
  isDemoUser: (user: { demo?: boolean }) => Boolean(user.demo),
}));
vi.mock('server-only', () => ({}));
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
  mocks.admin.mockReturnValue({ rpc: mocks.rpc });
  vi.stubEnv('ADMIN_EMAILS', 'admin@example.test');
  mocks.user.mockResolvedValue({ data: { user: { id: viewer, email: 'admin@example.test' } } });
});

describe('방명록 서버 액션', () => {
  it('비로그인 방문자는 방명록을 읽을 수만 있고 쓰거나 신고할 수 없다', async () => {
    mocks.user.mockResolvedValue({ data: { user: null } });
    mocks.page.mockResolvedValue({ entries: [], board: [], nextCursor: null });
    expect((await loadGuestbookAction(room)).ok).toBe(true);
    expect(mocks.page).toHaveBeenCalledWith(room, null, undefined);
    expect((await leaveGuestbookNoteAction(room, note, '쪽지', true)).ok).toBe(false);
    expect((await reportGuestbookNoteAction(note, 'spam', null)).ok).toBe(false);
    expect(mocks.admin).not.toHaveBeenCalled();
  });

  it('관리자가 아닌 일반 회원도 방명록을 남긴다', async () => {
    mocks.user.mockResolvedValue({ data: { user: { id: viewer, email: 'member@example.test' } } });
    mocks.rpc.mockResolvedValue({ error: null });
    await leaveGuestbookNoteAction(room, note, '쪽지', true);
    expect(mocks.rpc).toHaveBeenCalledWith('submit_library_guestbook_note', expect.objectContaining({
      p_author_id: viewer,
      p_room_owner_id: room,
    }));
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

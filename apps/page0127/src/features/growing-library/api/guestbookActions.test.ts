import { beforeEach, describe, expect, it, vi } from 'vitest';

import { leaveGuestbookNoteAction, reportGuestbookNoteAction } from './guestbookActions';

const mocks = vi.hoisted(() => ({
  user: vi.fn(),
  allowed: vi.fn(),
  rpc: vi.fn(),
  admin: vi.fn(),
}));

vi.mock('@/shared/config/supabase/server', () => ({
  createClient: async () => ({ auth: { getUser: mocks.user } }),
}));
vi.mock('@/shared/config/supabase/admin', () => ({ createAdminClient: mocks.admin }));
vi.mock('@/shared/lib/demo/demoAccount', () => ({
  DEMO_READ_ONLY_MESSAGE: '체험 계정은 읽기 전용이에요.',
  isDemoUser: (user: { demo?: boolean }) => Boolean(user.demo),
}));
vi.mock('./roomAccess', () => ({
  canAccessGrowingLibrary: mocks.allowed,
  ROOM_ACCESS_MESSAGE: '아직 자라는 서재를 이용할 수 없어요.',
}));
vi.mock('./getGuestbookPage', () => ({
  getGuestbookEntry: vi.fn(),
  getGuestbookPage: vi.fn(),
  getGuestbookUnreadCount: vi.fn(),
  getGuestbookWindow: vi.fn(),
}));

const viewer = '00000000-0000-0000-0000-000000000001';
const room = '00000000-0000-0000-0000-000000000002';
const note = '00000000-0000-0000-0000-000000000003';

beforeEach(() => {
  vi.resetAllMocks();
  mocks.admin.mockReturnValue({ rpc: mocks.rpc });
  mocks.user.mockResolvedValue({ data: { user: { id: viewer } } });
  mocks.allowed.mockResolvedValue(true);
});

describe('방명록 서버 액션', () => {
  it('미허용 계정과 체험 계정은 관리자 DB 호출 전에 거절한다', async () => {
    mocks.allowed.mockResolvedValue(false);
    expect((await leaveGuestbookNoteAction(room, note, '쪽지', true)).ok).toBe(false);
    expect((await reportGuestbookNoteAction(note, 'spam', null)).ok).toBe(false);
    mocks.allowed.mockResolvedValue(true);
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

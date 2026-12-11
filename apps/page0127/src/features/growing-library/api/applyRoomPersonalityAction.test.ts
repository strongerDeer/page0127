import { beforeEach, describe, expect, it, vi } from 'vitest';

import { applyRoomPersonalityAction } from './applyRoomPersonalityAction';

const mocks = vi.hoisted(() => ({
  getUser: vi.fn(),
  updateUser: vi.fn(),
  getRoomPersonalityResult: vi.fn(),
  revalidatePath: vi.fn(),
}));

vi.mock('./roomAccess', () => ({
  canAccessGrowingLibrary: async () => true,
  ROOM_ACCESS_MESSAGE: '아직 자라는 서재를 이용할 수 없어요.',
}));

vi.mock('next/cache', () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock('@/shared/config/supabase/server', () => ({
  createClient: async () => ({
    auth: { getUser: mocks.getUser, updateUser: mocks.updateUser },
  }),
}));
vi.mock('./getRoomPersonalityResult', () => ({
  getRoomPersonalityResult: mocks.getRoomPersonalityResult,
}));

describe('미리 본 서재 성향 적용', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.getUser.mockResolvedValue({ data: { user: { id: 'owner' } } });
    mocks.getRoomPersonalityResult.mockResolvedValue({
      id: 'latest-result',
      slug: 'underline',
    });
    mocks.updateUser.mockResolvedValue({ error: null });
  });

  it('본인의 최신 결과를 다시 검증하고 선택한 성향만 계정에 저장한다', async () => {
    expect(
      await applyRoomPersonalityAction('test', 'latest-result', 'underline')
    ).toEqual({ ok: true });
    expect(mocks.getRoomPersonalityResult).toHaveBeenCalledWith(
      expect.anything(),
      'owner',
      'test'
    );
    expect(mocks.updateUser).toHaveBeenCalledExactlyOnceWith({
      data: {
        growing_library_personality: {
          slug: 'underline',
          appliedAt: expect.any(String),
        },
      },
    });
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/library/room');
  });

  it('미리 본 결과가 갱신됐거나 요청의 성향이 다르면 현재 방을 유지한다', async () => {
    expect(
      (await applyRoomPersonalityAction('test', 'old-result', 'underline')).ok
    ).toBe(false);
    expect(
      (await applyRoomPersonalityAction('test', 'latest-result', 'pause')).ok
    ).toBe(false);
    expect(mocks.updateUser).not.toHaveBeenCalled();
  });

  it('비로그인과 체험 계정은 결과를 읽거나 저장할 수 없다', async () => {
    mocks.getUser.mockResolvedValueOnce({ data: { user: null } });
    mocks.getUser.mockResolvedValueOnce({
      data: { user: { id: 'demo', app_metadata: { demo: true } } },
    });
    expect(
      (await applyRoomPersonalityAction('test', 'latest-result', 'underline'))
        .ok
    ).toBe(false);
    expect(
      (await applyRoomPersonalityAction('test', 'latest-result', 'underline'))
        .ok
    ).toBe(false);
    expect(mocks.getRoomPersonalityResult).not.toHaveBeenCalled();
    expect(mocks.updateUser).not.toHaveBeenCalled();
  });
});

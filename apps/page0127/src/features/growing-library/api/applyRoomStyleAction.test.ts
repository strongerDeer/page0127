import { beforeEach, describe, expect, it, vi } from 'vitest';

import { applyRoomStyleAction } from './applyRoomStyleAction';

const mocks = vi.hoisted(() => ({
  getUser: vi.fn(),
  writeRoomAppearance: vi.fn(),
  revalidatePath: vi.fn(),
}));

vi.mock('./roomAccess', () => ({
  canAccessGrowingLibrary: async () => true,
  ROOM_ACCESS_MESSAGE: '아직 자라는 서재를 이용할 수 없어요.',
}));

vi.mock('next/cache', () => ({ revalidatePath: mocks.revalidatePath }));
vi.mock('@/shared/config/supabase/server', () => ({
  createClient: async () => ({
    auth: { getUser: mocks.getUser },
  }),
}));

vi.mock('./writeRoomAppearance', () => ({
  writeRoomAppearance: mocks.writeRoomAppearance,
}));

describe('서재 스타일 설정', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.getUser.mockResolvedValue({ data: { user: { id: 'owner' } } });
    mocks.writeRoomAppearance.mockResolvedValue(true);
  });

  it('고른 스타일을 성향 설정과 독립적인 값으로 저장한다', async () => {
    expect(await applyRoomStyleAction('brown')).toEqual({ ok: true });
    expect(mocks.writeRoomAppearance).toHaveBeenCalledExactlyOnceWith('owner', {
      style: 'brown',
    });
    expect(mocks.revalidatePath).toHaveBeenCalledWith('/library/room');
  });

  it('목록에 없는 색과 체험 계정의 요청은 저장하지 않는다', async () => {
    expect((await applyRoomStyleAction('#abcdef')).ok).toBe(false);
    for (const removed of ['navy', 'charcoal', 'green', 'purple']) {
      expect((await applyRoomStyleAction(removed)).ok).toBe(false);
    }
    mocks.getUser.mockResolvedValueOnce({
      data: { user: { id: 'demo', app_metadata: { demo: true } } },
    });
    expect((await applyRoomStyleAction('blue')).ok).toBe(false);
    expect(mocks.writeRoomAppearance).not.toHaveBeenCalled();
  });
});

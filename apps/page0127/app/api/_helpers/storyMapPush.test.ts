import { beforeEach, describe, expect, it, vi } from 'vitest';

import { sendPendingMapPushes } from './storyMapPush';
const mocks = vi.hoisted(() => ({
  rpc: vi.fn(),
  send: vi.fn(),
  configured: vi.fn(),
}));
vi.mock('server-only', () => ({}));
vi.mock('@/shared/config/supabase/admin', () => ({
  createAdminClient: () => ({ rpc: mocks.rpc }),
}));
vi.mock('./push', () => ({
  sendPushForNotifications: mocks.send,
  isPushConfigured: mocks.configured,
}));
beforeEach(() => {
  vi.clearAllMocks();
  mocks.configured.mockReturnValue(true);
});
describe('인물관계도 완성 푸시', () => {
  it('푸시가 설정되지 않으면 발송 대기를 유지한다', async () => {
    mocks.configured.mockReturnValue(false);
    await sendPendingMapPushes('book');
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
  it('공개한 책의 신청자가 100명을 넘으면 다음 묶음까지 보낸다', async () => {
    const first = Array.from({ length: 100 }, (_, id) => ({ id }));
    const last = [{ id: 100 }];
    mocks.rpc
      .mockResolvedValueOnce({ data: first })
      .mockResolvedValueOnce({ data: last });
    await sendPendingMapPushes('book');
    expect(mocks.rpc).toHaveBeenCalledWith('claim_story_map_pushes', {
      p_book_id: 'book',
    });
    expect(mocks.send).toHaveBeenCalledTimes(2);
    expect(mocks.send).toHaveBeenNthCalledWith(1, first);
    expect(mocks.send).toHaveBeenNthCalledWith(2, last);
  });
  it('정기 확인 때 대기 중인 알림이 없다면 발송하지 않는다', async () => {
    mocks.rpc.mockResolvedValueOnce({ data: [] });
    await sendPendingMapPushes();
    expect(mocks.rpc).toHaveBeenCalledWith('claim_story_map_pushes', {
      p_book_id: null,
    });
    expect(mocks.send).not.toHaveBeenCalled();
  });
});

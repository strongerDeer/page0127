import { expect, it, vi } from 'vitest';

import { readNotifications } from './readNotifications';

const db = vi.hoisted(() => ({ from: vi.fn() }));
vi.mock('@/shared/config/supabase/server', () => ({
  createClient: async () => db,
}));
vi.mock('./notificationTargets', () => ({
  loadNotificationTargets: async () => () => null,
}));

const result = (data: unknown[], error: Error | null = null) => ({
  data,
  error,
  select: vi.fn().mockReturnThis(),
  eq: vi.fn().mockReturnThis(),
  range: vi.fn().mockReturnThis(),
  order: vi.fn().mockReturnThis(),
  in: vi.fn().mockReturnThis(),
});

it('첫 페이지는 인증된 수신자에게 온 최신 20건과 해당 수신자 책 봉투만 읽는다', async () => {
  const list = result([{ id: 'n1', actor_id: 'actor', type: 'reading_nudge' }]);
  const profiles = result([{ id: 'actor', nickname: '리더' }]);
  const envelopes = result([{ notification_id: 'n1', kind: 'note' }]);
  db.from
    .mockReturnValueOnce(list)
    .mockReturnValueOnce(profiles)
    .mockReturnValueOnce(envelopes);
  expect(await readNotifications({ userId: 'me' })).toMatchObject([
    { actor: { nickname: '리더' }, envelope: { kind: 'note' } },
  ]);
  expect(list.eq).toHaveBeenCalledWith('user_id', 'me');
  expect(envelopes.eq).toHaveBeenCalledWith('user_id', 'me');
  expect(list.range).toHaveBeenCalledWith(0, 19);
  expect(list.order.mock.calls.map(([key]) => key)).toEqual([
    'created_at',
    'id',
  ]);
});

it('추가 페이지의 읽지 않음 필터와 범위를 유지한다', async () => {
  const list = result([]);
  db.from.mockReturnValueOnce(list);
  expect(
    await readNotifications({ userId: 'me', offset: 20, is_read: false })
  ).toEqual([]);
  expect(list.eq).toHaveBeenCalledWith('is_read', false);
  expect(list.range).toHaveBeenCalledWith(20, 39);
});

it('서버 조회 실패를 빈 목록으로 오인하지 않는다', async () => {
  db.from.mockReturnValueOnce(result([], new Error('offline')));
  await expect(readNotifications({ userId: 'me' })).rejects.toThrow('offline');
});

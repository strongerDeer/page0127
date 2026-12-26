import { expect, it, vi } from 'vitest';

import { getPublishedRoomAppearance } from './getPublishedRoomAppearance';

const maybeSingle = vi.hoisted(() => vi.fn());

vi.mock('server-only', () => ({}));
vi.mock('@/shared/config/supabase/admin', () => ({
  createAdminClient: () => ({
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle }) }) }),
  }),
}));

it('처음 방문한 주인과 설정 조회에 실패한 주인을 구분한다', async () => {
  maybeSingle
    .mockResolvedValueOnce({ data: null, error: null })
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValueOnce({ data: { avatar: 'woman' }, error: null });

  expect((await getPublishedRoomAppearance('owner')).avatar).toBeNull();
  expect((await getPublishedRoomAppearance('owner')).avatar).toBeUndefined();
  expect((await getPublishedRoomAppearance('owner')).avatar).toBe('woman');
});

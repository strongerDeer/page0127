import { beforeEach, describe, expect, it, vi } from 'vitest';

import { setTasteTestResultPublicAction } from './setTasteTestResultPublicAction';

const { client, revalidatePath } = vi.hoisted(() => ({
  client: vi.fn(),
  revalidatePath: vi.fn(),
}));

vi.mock('next/cache', () => ({ revalidatePath }));
vi.mock('@/shared/config/supabase/server', () => ({ createClient: client }));
vi.mock('@/shared/lib/demo/demoAccount', () => ({
  isDemoUser: () => false,
}));

const serve = (affected: string[]) => {
  const update = vi.fn();
  const restrict = vi.fn();
  const select = vi.fn().mockResolvedValue({
    data: affected.map((id) => ({ id })),
    error: null,
  });
  update.mockReturnValue({ eq: restrict });
  restrict.mockReturnValue({ eq: restrict, select });
  const from = vi.fn((table: string) =>
    table === 'taste_test_results'
      ? { update }
      : {
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({ data: { username: 'owner-shelf' } }),
            }),
          }),
        }
  );
  client.mockResolvedValue({
    auth: { getUser: async () => ({ data: { user: { id: 'owner' } } }) },
    from,
  });
  return { update, restrict, from };
};

beforeEach(() => {
  vi.resetAllMocks();
});

describe('독서 성향 공개 전환 후 서재 갱신', () => {
  it.each([true, false])(
    '본인이 변경하면 일반 서재를 갱신한다 (%s)',
    async (isPublic) => {
      const { update, restrict } = serve(['result']);
      await expect(
        setTasteTestResultPublicAction('result', isPublic)
      ).resolves.toEqual({ ok: true });
      expect(update).toHaveBeenCalledWith({ is_public: isPublic });
      expect(restrict).toHaveBeenCalledWith('id', 'result');
      expect(restrict).toHaveBeenCalledWith('user_id', 'owner');
      expect(revalidatePath).toHaveBeenCalledWith('/owner-shelf');
    }
  );

  it('수정할 수 없는 결과면 서재 캐시를 갱신하지 않는다', async () => {
    const { from } = serve([]);
    await expect(
      setTasteTestResultPublicAction('another-result', true)
    ).resolves.toEqual({ ok: false });
    expect(from).toHaveBeenCalledTimes(1);
    expect(revalidatePath).not.toHaveBeenCalled();
  });
});

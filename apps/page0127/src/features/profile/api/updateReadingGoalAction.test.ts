import { afterEach, describe, expect, it, vi } from 'vitest';

import { updateReadingGoalAction } from './updateReadingGoalAction';

const { update } = vi.hoisted(() => ({ update: vi.fn() }));

vi.mock('@/shared/config/supabase/server', () => ({
  createClient: async () => ({
    auth: { getUser: async () => ({ data: { user: { id: 'owner' } } }) },
    from: () => ({ update }),
  }),
}));

describe('올해 독서 목표 저장', () => {
  afterEach(() => {
    vi.useRealTimers();
    update.mockReset();
  });

  it.each([
    ['2026-12-31T14:59:59.999Z', 2026],
    ['2026-12-31T15:00:00.000Z', 2027],
  ])('서버 시각 %s를 서울 기준 %i년 목표로 저장한다', async (date, year) => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(date));
    const eq = vi.fn().mockResolvedValue({ error: null });
    update.mockReturnValue({ eq });
    const form = new FormData();
    form.set('target', '12');
    form.set('year', '2025');

    await expect(
      updateReadingGoalAction({ status: 'idle', message: '' }, form)
    ).resolves.toMatchObject({ status: 'success', year });
    expect(update).toHaveBeenCalledWith({
      reading_goal: { year, target: 12 },
      updated_at: date,
    });
    expect(eq).toHaveBeenCalledWith('id', 'owner');
  });
});

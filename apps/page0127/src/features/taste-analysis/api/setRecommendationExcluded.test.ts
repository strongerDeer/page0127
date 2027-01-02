import { expect, it, vi } from 'vitest';

import { DEMO_READ_ONLY_MESSAGE } from '@/shared/lib/demo/demoAccount';

import { setRecommendationExcluded } from './setRecommendationExcluded';

const from = vi.hoisted(() => vi.fn());
vi.mock('@/shared/config/supabase/server', () => ({
  createClient: async () => ({
    auth: {
      getUser: async () => ({
        data: { user: { app_metadata: { demo: true } } },
      }),
    },
    from,
  }),
}));
vi.mock('next/cache', () => ({ refresh: vi.fn() }));

it.each([true, false])(
  '체험 계정에서는 추천 제외와 복원을 모두 저장 전에 막는다 (제외 %s)',
  async (hide) => {
    const result = await setRecommendationExcluded(
      'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
      hide
    );
    expect(result).toEqual({ ok: false, message: DEMO_READ_ONLY_MESSAGE });
    expect(from).not.toHaveBeenCalled();
  }
);

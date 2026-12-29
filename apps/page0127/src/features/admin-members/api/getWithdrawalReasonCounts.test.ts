import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  assertAdmin: vi.fn(),
  from: vi.fn(),
  select: vi.fn(),
}));

vi.mock('server-only', () => ({}));
vi.mock('@/shared/config/supabase/admin', () => ({
  createAdminClient: () => ({ from: mocks.from }),
}));
vi.mock('@/shared/lib/admin/assertAdmin', () => ({
  assertAdmin: mocks.assertAdmin,
}));

import { getWithdrawalReasonCounts } from './getWithdrawalReasonCounts';

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  mocks.from.mockReturnValue({ select: mocks.select });
});

afterEach(() => vi.restoreAllMocks());

describe('탈퇴 사유 집계 조회', () => {
  it('관리자 확인이 실패하면 집계를 읽지 않는다', async () => {
    mocks.assertAdmin.mockRejectedValue(new Error('not found'));
    await expect(getWithdrawalReasonCounts()).rejects.toThrow('not found');
    expect(mocks.from).not.toHaveBeenCalled();
  });

  it('사유와 건수만 읽어 5건 이상인 사유의 건수만 표시한다', async () => {
    mocks.select.mockResolvedValue({
      data: [
        { reason: 'less_use', response_count: 5 },
        { reason: 'other', response_count: 4 },
      ],
      error: null,
    });
    const result = await getWithdrawalReasonCounts();
    expect(mocks.from).toHaveBeenCalledExactlyOnceWith(
      'account_withdrawal_reason_counts'
    );
    expect(mocks.select).toHaveBeenCalledExactlyOnceWith(
      'reason, response_count'
    );
    expect(result).toHaveLength(6);
    expect(result).toContainEqual({ label: '사용할 일이 줄었어요', count: 5 });
    expect(result?.filter(({ count }) => count === null)).toHaveLength(5);
  });

  it('집계가 없거나 아직 배포되지 않은 경우를 0건과 구분한다', async () => {
    mocks.select.mockResolvedValue({ data: null, error: { code: '42P01' } });
    expect(await getWithdrawalReasonCounts()).toBeNull();
  });
});

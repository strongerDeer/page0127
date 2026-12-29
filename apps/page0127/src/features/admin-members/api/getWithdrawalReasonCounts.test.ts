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

  it('현재 선택지 순서로 5건 이상만 표시하고 과거 사유의 건수는 합치지 않는다', async () => {
    mocks.select.mockResolvedValue({
      data: [
        { reason: 'less_use', response_count: 5 },
        { reason: 'technical_issues', response_count: 6 },
        { reason: 'another_reading_service', response_count: 7 },
        { reason: 'another_service', response_count: 12 },
        { reason: 'privacy', response_count: 15 },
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
    expect(result).toEqual([
      { label: '사용할 일이 줄었어요', count: 5 },
      { label: '책 등록이나 관리가 불편해요', count: null },
      { label: '원하는 기능이 없어요', count: null },
      { label: '오류가 발생하거나 속도가 느려요', count: 6 },
      { label: '다른 독서 서비스를 이용해요', count: 7 },
      { label: '기타', count: null },
    ]);
  });

  it('집계가 없거나 아직 배포되지 않은 경우를 0건과 구분한다', async () => {
    mocks.select.mockResolvedValue({ data: null, error: { code: '42P01' } });
    expect(await getWithdrawalReasonCounts()).toBeNull();
  });
});

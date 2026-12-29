import { createAdminClient } from '@/shared/config/supabase/admin';
import { assertAdmin } from '@/shared/lib/admin/assertAdmin';

import { WITHDRAWAL_REASONS } from '@/features/auth/model/withdrawalReason';

import 'server-only';

export const MIN_VISIBLE_WITHDRAWAL_RESPONSES = 5;

export async function getWithdrawalReasonCounts() {
  await assertAdmin();
  const { data, error } = await createAdminClient()
    .from('account_withdrawal_reason_counts')
    .select('reason, response_count');
  if (error) {
    console.warn('[admin] 탈퇴 사유 집계 조회 실패');
    return null;
  }

  const counts = new Map(data.map((row) => [row.reason, row.response_count]));
  return WITHDRAWAL_REASONS.map(({ value, label }) => {
    const count = counts.get(value) ?? 0;
    return {
      label,
      count: count >= MIN_VISIBLE_WITHDRAWAL_RESPONSES ? count : null,
    };
  });
}

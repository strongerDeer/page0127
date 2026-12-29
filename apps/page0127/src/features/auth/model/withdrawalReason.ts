export const WITHDRAWAL_REASONS = [
  { value: 'less_use', label: '사용할 일이 줄었어요' },
  { value: 'recording_difficulty', label: '책 등록이나 관리가 불편해요' },
  { value: 'missing_feature', label: '원하는 기능이 없어요' },
  { value: 'another_service', label: '다른 기록 서비스를 이용해요' },
  { value: 'privacy', label: '개인정보가 걱정돼요' },
  { value: 'other', label: '기타' },
] as const;

export type WithdrawalReason = (typeof WITHDRAWAL_REASONS)[number]['value'];

export function readWithdrawalReason(value: unknown): WithdrawalReason | null {
  return (
    WITHDRAWAL_REASONS.find((reason) => reason.value === value)?.value ?? null
  );
}

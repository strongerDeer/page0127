export type AuthErrorReason = 'cancelled' | 'expired' | 'unknown';

const EXPIRED_CODES = new Set([
  'flow_state_expired',
  'flow_state_not_found',
  'otp_expired',
]);

export function toAuthErrorReason(params: URLSearchParams): AuthErrorReason {
  const code = params.get('error_code');
  if (code && EXPIRED_CODES.has(code)) return 'expired';

  // 카카오는 취소와 이용 조건에 따른 거절에 같은 access_denied를 사용한다.
  // 공급자가 명시한 취소 문구만 비교하며 원문은 표시하거나 계측에 넘기지 않는다.
  if (
    !code &&
    params.get('error') === 'access_denied' &&
    params.get('error_description')?.trim().toLowerCase() ===
      'user denied access'
  ) {
    return 'cancelled';
  }

  return 'unknown';
}

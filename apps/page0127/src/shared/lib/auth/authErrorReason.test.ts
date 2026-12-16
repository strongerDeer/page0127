import { describe, expect, it } from 'vitest';

import { toAuthErrorReason } from './authErrorReason';

describe('toAuthErrorReason', () => {
  it('공급자가 취소를 명시하면 cancelled', () => {
    expect(
      toAuthErrorReason(
        new URLSearchParams(
          'error=access_denied&error_description=User+denied+access'
        )
      )
    ).toBe('cancelled');
  });

  it('flow_state_expired면 expired', () => {
    expect(
      toAuthErrorReason(
        new URLSearchParams(
          'error=invalid_request&error_code=flow_state_expired'
        )
      )
    ).toBe('expired');
  });

  it('flow_state_not_found면 expired', () => {
    // 뒤로가기로 오래된 콜백 URL 을 다시 여는 경우 — 사용자에게는 '만료'와 같다
    expect(
      toAuthErrorReason(new URLSearchParams('error_code=flow_state_not_found'))
    ).toBe('expired');
  });

  it('otp_expired면 expired', () => {
    expect(
      toAuthErrorReason(new URLSearchParams('error_code=otp_expired'))
    ).toBe('expired');
  });

  it('만료 코드가 access_denied보다 우선한다', () => {
    // 둘 다 실려 오면 더 구체적인 쪽을 택한다
    expect(
      toAuthErrorReason(
        new URLSearchParams('error=access_denied&error_code=flow_state_expired')
      )
    ).toBe('expired');
  });

  it('모르는 error_code면 unknown', () => {
    expect(
      toAuthErrorReason(
        new URLSearchParams('error=server_error&error_code=unexpected_failure')
      )
    ).toBe('unknown');
  });

  it('빈 파라미터면 unknown', () => {
    expect(toAuthErrorReason(new URLSearchParams(''))).toBe('unknown');
  });

  it.each([
    'error=access_denied',
    'error=access_denied&error_description=Not+allowed+under+age+14',
    'error=access_denied&error_code=user_banned',
    'error=access_denied&error_code=signup_disabled&error_description=User+denied+access',
  ])(
    '모호하거나 이용 조건에 따른 거절은 취소로 판정하지 않는다 (%s)',
    (query) => {
      expect(toAuthErrorReason(new URLSearchParams(query))).toBe('unknown');
    }
  );
});

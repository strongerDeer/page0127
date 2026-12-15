import { afterEach, expect, it, vi } from 'vitest';

import { LOGIN_OUTCOME, takeLoginOutcome } from './loginOutcome';

afterEach(() => vi.unstubAllGlobals());
it('인증 결과는 한 번만 전송하고 임의의 이벤트명은 허용하지 않는다', () => {
  vi.stubGlobal('document', {
    cookie: 'other=abc; ' + LOGIN_OUTCOME + '=login_success',
  });
  expect(takeLoginOutcome()).toBe('login_success');
  expect(takeLoginOutcome()).toBeNull();
  document.cookie = LOGIN_OUTCOME + '=book_add';
  expect(takeLoginOutcome()).toBeNull();
});

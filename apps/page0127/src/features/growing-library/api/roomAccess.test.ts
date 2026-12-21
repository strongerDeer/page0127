import { afterEach, expect, it, vi } from 'vitest';

import { canAccessGrowingLibrary } from './roomAccess';

vi.mock('server-only', () => ({}));
afterEach(() => { vi.unstubAllEnvs(); });

it('관리자 명단에 있는 로그인 계정만 접근한다', async () => {
  vi.stubEnv('ADMIN_EMAILS', 'other@example.test, admin@example.test');
  const admin = { id: 'admin', email: 'Admin@example.test' };
  const tester = { id: 'tester', email: 'tester@example.test', is_test: true };
  expect(await canAccessGrowingLibrary(admin)).toBe(true);
  expect(await canAccessGrowingLibrary(null)).toBe(false);
  expect(await canAccessGrowingLibrary(tester)).toBe(false);
  expect(await canAccessGrowingLibrary({ id: 'member' })).toBe(false);
  expect(await canAccessGrowingLibrary({ ...admin, is_anonymous: true })).toBe(false);
  vi.stubEnv('ADMIN_EMAILS', '');
  expect(await canAccessGrowingLibrary(admin)).toBe(false);
});

import { afterEach, expect, it, vi } from 'vitest';

import { canAccessGrowingLibrary } from './roomAccess';

vi.mock('server-only', () => ({}));
afterEach(() => { vi.unstubAllEnvs(); });

it('로그인한 회원은 누구나 자기 자라는 서재를 쓴다', async () => {
  vi.stubEnv('ADMIN_EMAILS', 'admin@example.test');
  expect(await canAccessGrowingLibrary({ id: 'admin', email: 'admin@example.test' })).toBe(true);
  expect(await canAccessGrowingLibrary({ id: 'member', email: 'member@example.test' })).toBe(true);
  // 이메일이 없는 소셜 계정(카카오 등)도 회원이다
  expect(await canAccessGrowingLibrary({ id: 'kakao', email: null })).toBe(true);
  // 관리자 명단이 비어도 회원 접근은 막히지 않는다
  vi.stubEnv('ADMIN_EMAILS', '');
  expect(await canAccessGrowingLibrary({ id: 'member', email: 'member@example.test' })).toBe(true);
});

it('비로그인과 익명 세션은 회원 기능(꾸미기·방명록 쓰기)을 쓸 수 없다', async () => {
  expect(await canAccessGrowingLibrary(null)).toBe(false);
  expect(await canAccessGrowingLibrary({ id: 'anon', is_anonymous: true })).toBe(false);
  expect(await canAccessGrowingLibrary({ id: '' })).toBe(false);
});

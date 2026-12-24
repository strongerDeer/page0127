import { afterEach, expect, it, vi } from 'vitest';

import {
  canAccessGrowingLibrary,
  canViewGrowingLibrary,
  GROWING_LIBRARY_OPEN,
  growingLibraryAccess,
} from './roomAccess';

vi.mock('server-only', () => ({}));
afterEach(() => { vi.unstubAllEnvs(); });

const admin = { id: 'admin', email: 'Admin@example.test' };
const member = { id: 'member', email: 'member@example.test' };

it('12/24 HJ: 첫 공개는 관리자만 — 스위치가 꺼져 있다', () => {
  expect(GROWING_LIBRARY_OPEN).toBe(false);
});

it('잠겨 있을 때: 관리자만 쓰고 구경한다', async () => {
  vi.stubEnv('ADMIN_EMAILS', 'other@example.test, admin@example.test');
  expect(await canAccessGrowingLibrary(admin)).toBe(true);
  expect(await canAccessGrowingLibrary(member)).toBe(false);
  expect(await canAccessGrowingLibrary(null)).toBe(false);
  expect(await canAccessGrowingLibrary({ ...admin, is_anonymous: true })).toBe(false);
  expect(await canViewGrowingLibrary(admin)).toBe(true);
  expect(await canViewGrowingLibrary(member)).toBe(false);
  expect(await canViewGrowingLibrary(null)).toBe(false);
  vi.stubEnv('ADMIN_EMAILS', '');
  expect(await canAccessGrowingLibrary(admin)).toBe(false);
});

it('열면: 로그인 회원 누구나 쓰고, 비로그인도 남의 방을 구경한다', () => {
  vi.stubEnv('ADMIN_EMAILS', 'admin@example.test');
  const open = (viewer: Parameters<typeof growingLibraryAccess>[0]) =>
    growingLibraryAccess(viewer, true);
  expect(open(member)).toEqual({ use: true, view: true });
  // 이메일이 없는 소셜 계정(카카오 등)도 회원이다
  expect(open({ id: 'kakao', email: null })).toEqual({ use: true, view: true });
  expect(open(null)).toEqual({ use: false, view: true });
  expect(open({ id: 'anon', is_anonymous: true })).toEqual({ use: false, view: true });
  expect(open({ id: '' })).toEqual({ use: false, view: true });
});

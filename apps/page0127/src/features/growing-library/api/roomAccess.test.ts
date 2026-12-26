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

// 12/24 HJ "일단 관리자만" → 12/26 HJ "방 공개 먼저"(연말 영상 전).
// 다시 잠글 때는 이 테스트와 roomAccess.ts 의 스위치 한 줄만 바꾼다.
it('12/26 HJ: 자라는 서재를 모두에게 연다 — 스위치가 켜져 있다', () => {
  expect(GROWING_LIBRARY_OPEN).toBe(true);
});

it('잠겨 있을 때: 관리자만 쓰고 구경한다', () => {
  vi.stubEnv('ADMIN_EMAILS', 'other@example.test, admin@example.test');
  const locked = (viewer: Parameters<typeof growingLibraryAccess>[0]) =>
    growingLibraryAccess(viewer, false);
  // 이메일 대소문자는 가리지 않는다
  expect(locked(admin)).toEqual({ use: true, view: true });
  expect(locked(member)).toEqual({ use: false, view: false });
  expect(locked(null)).toEqual({ use: false, view: false });
  expect(locked({ ...admin, is_anonymous: true })).toEqual({ use: false, view: false });
  vi.stubEnv('ADMIN_EMAILS', '');
  expect(locked(admin)).toEqual({ use: false, view: false });
});

it('서버가 쓰는 판정은 지금 스위치 값을 그대로 따른다', async () => {
  vi.stubEnv('ADMIN_EMAILS', 'admin@example.test');
  for (const viewer of [admin, member, null]) {
    const expected = growingLibraryAccess(viewer, GROWING_LIBRARY_OPEN);
    expect(await canAccessGrowingLibrary(viewer)).toBe(expected.use);
    expect(await canViewGrowingLibrary(viewer)).toBe(expected.view);
  }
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

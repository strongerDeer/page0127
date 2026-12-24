import { afterEach, beforeEach, expect, it, vi } from 'vitest';

import { GET } from './route';

const { admin, query, check } = vi.hoisted(() => {
  const query = {
    select: vi.fn(),
    eq: vi.fn(),
    order: vi.fn(),
  };
  return { admin: vi.fn(), query, check: vi.fn() };
});
vi.mock('server-only', () => ({}));
vi.mock('@/shared/lib/admin/assertAdmin', () => ({ getAdminUser: admin }));
vi.mock('@/shared/config/supabase/server', () => ({
  createClient: () => ({ from: () => query }),
}));
vi.mock('@/features/library-loan/api/checkBook', () => ({
  checkBook: check,
}));

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv('DATA4LIBRARY_AUTH_KEY', 'test-key');
  admin.mockResolvedValue({ id: 'me' });
  query.select.mockReturnValue(query);
  query.eq.mockReturnValue(query);
  query.order.mockResolvedValue({
    data: [
      { isbn: '9788936434120' },
      { isbn: '9788936434120' }, // 같은 책을 두 번 담은 경우
      { isbn: 'K000000000000' },
      { isbn: '9788972758624' },
    ],
    error: null,
  });
  check.mockResolvedValue({ hasBook: true, loanAvailable: true });
});
afterEach(() => {
  vi.unstubAllEnvs();
});

it('관리자가 아니면 404 이고 아무것도 조회하지 않는다', async () => {
  admin.mockResolvedValue(null);
  expect((await GET()).status).toBe(404);
  expect(query.select).not.toHaveBeenCalled();
  expect(check).not.toHaveBeenCalled();
});

it('키가 없으면 503 이고 호출하지 않는다', async () => {
  vi.stubEnv('DATA4LIBRARY_AUTH_KEY', '');
  expect((await GET()).status).toBe(503);
  expect(check).not.toHaveBeenCalled();
});

it('내 읽고 싶은 책의 ISBN13 을 중복 없이 조회한다', async () => {
  const res = await GET();
  expect(query.eq).toHaveBeenCalledWith('user_id', 'me');
  expect(query.eq).toHaveBeenCalledWith('status', 'want_to_read');
  expect(check.mock.calls.map(([isbn]) => isbn)).toEqual([
    '9788936434120',
    '9788972758624',
  ]);
  expect(Object.keys((await res.json()).results)).toHaveLength(2);
});

it('일부만 실패하면 성공한 것만 돌려준다', async () => {
  check.mockRejectedValueOnce(new Error('timeout'));
  const res = await GET();
  expect(res.status).toBe(200);
  expect(Object.keys((await res.json()).results)).toEqual(['9788972758624']);
});

it('전부 실패하면 502', async () => {
  check.mockRejectedValue(new Error('down'));
  expect((await GET()).status).toBe(502);
});

it('DB 조회가 실패하면 503', async () => {
  query.order.mockResolvedValue({ data: null, error: { message: 'x' } });
  expect((await GET()).status).toBe(503);
});

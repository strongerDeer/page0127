import { beforeEach, expect, it, vi } from 'vitest';

import { verifyRoomExport } from './verifyRoomExport';

const db = vi.hoisted(() => ({
  getUser: vi.fn(),
  from: vi.fn().mockReturnThis(),
  select: vi.fn().mockReturnThis(),
  eq: vi.fn().mockReturnThis(),
  order: vi.fn().mockReturnThis(),
  range: vi.fn(),
}));
vi.mock('server-only', () => ({}));
vi.mock('@/shared/config/supabase/server', () => ({
  createClient: async () => Object.assign(db, { auth: { getUser: db.getUser } }),
}));

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv('ADMIN_EMAILS', 'admin@example.test');
  db.getUser.mockResolvedValue({ data: { user: { id: 'owner', email: 'admin@example.test' } } });
});

it('체험 계정은 내보내기용 기록을 조회하지 않는다', async () => {
  db.getUser.mockResolvedValueOnce({
    data: { user: { id: 'owner', email: 'admin@example.test', app_metadata: { demo: true } } },
  });
  expect(await verifyRoomExport('owner', ['book'])).toBe(false);
  expect(db.from).not.toHaveBeenCalled();
});

it('본인의 최신 공개 기록만 대조한다', async () => {
  db.range.mockResolvedValueOnce({ data: [{ id: 'old' }] });
  expect(await verifyRoomExport('owner', ['old'])).toBe(true);
  expect(db.eq).toHaveBeenCalledWith('user_id', 'owner');
  expect(db.eq).toHaveBeenCalledWith('is_public', true);
  expect(db.select).toHaveBeenCalledWith('id');
});

it('저장 직전 비공개로 바뀐 회독을 같은 책의 이전 공개 회독으로 허용하지 않는다', async () => {
  db.range.mockResolvedValueOnce({ data: [{ id: 'old' }] });
  expect(await verifyRoomExport('owner', ['old', 'changed'])).toBe(false);
});

it('조회 실패나 로그인 계정 변경 시 파일 제공을 멈춘다', async () => {
  db.range.mockResolvedValueOnce({ error: { message: 'timeout' }, data: null });
  expect(await verifyRoomExport('owner', ['book'])).toBe(false);
  expect(await verifyRoomExport('other', ['book'])).toBe(false);
  expect(db.from).toHaveBeenCalledTimes(1);
});

it('천 권 뒤에 있는 공개 기록도 확인한다', async () => {
  db.range.mockResolvedValueOnce({ data: Array.from({ length: 1000 }, (_, i) => ({ id: String(i) })) })
    .mockResolvedValueOnce({ data: [{ id: 'last' }] });
  expect(await verifyRoomExport('owner', ['last'])).toBe(true);
  expect(db.range).toHaveBeenLastCalledWith(1000, 1999);
});

import { beforeEach, expect, it, vi } from 'vitest';

import { DELETE } from './route';

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  rpc: vi.fn(),
  notify: vi.fn(),
  revalidate: vi.fn(),
}));

vi.mock('../../../../_helpers/auth', () => ({
  getCurrentUser: mocks.auth,
  getSupabaseClient: async () => ({ rpc: mocks.rpc }),
}));
vi.mock('../../../../_helpers/bookDeletion', () => ({
  removeDeletedBookNotifications: mocks.notify,
}));
vi.mock('@/shared/lib/cache/revalidateBookInfoPages', () => ({
  revalidateBookInfoPages: mocks.revalidate,
}));

const isbn = '9788936434267';
const remove = () =>
  DELETE(new Request(`http://localhost/api/books/info/${isbn}/wishlist`), {
    params: Promise.resolve({ isbn }),
  });

beforeEach(() => {
  vi.resetAllMocks();
  mocks.auth.mockResolvedValue({ user: { id: 'viewer' }, error: null });
});

it('해제한 항목만 알림을 정리하고 캐시를 갱신한다', async () => {
  mocks.rpc.mockResolvedValue({ data: ['wish-id'], error: null });

  const response = await remove();

  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ isWishlisted: false });
  expect(mocks.rpc).toHaveBeenCalledWith('remove_book_wishlist', {
    p_isbn: isbn,
  });
  expect(mocks.notify).toHaveBeenCalledWith(['wish-id']);
  expect(mocks.revalidate).toHaveBeenCalledOnce();
});

it('보호할 기록이 있으면 알림을 보존하고 서재로 안내한다', async () => {
  mocks.rpc.mockResolvedValue({ data: null, error: null });

  expect((await remove()).status).toBe(409);
  expect(mocks.notify).not.toHaveBeenCalled();
});

it('DB에서 동시 변경을 감지하면 충돌로 답한다', async () => {
  mocks.rpc.mockResolvedValue({ data: null, error: { code: '40001' } });

  expect((await remove()).status).toBe(409);
  expect(mocks.notify).not.toHaveBeenCalled();
});

it('이미 해제된 책은 성공으로 답한다', async () => {
  mocks.rpc.mockResolvedValue({ data: [], error: null });

  const response = await remove();

  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ isWishlisted: false });
  expect(mocks.notify).not.toHaveBeenCalled();
});

it('비로그인 요청은 책을 조회하기 전에 거절한다', async () => {
  mocks.auth.mockResolvedValue({
    user: null,
    error: new Response(null, { status: 401 }),
  });

  expect((await remove()).status).toBe(401);
  expect(mocks.rpc).not.toHaveBeenCalled();
});

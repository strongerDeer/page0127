import { beforeEach, expect, it, vi } from 'vitest';

import { DELETE } from './route';

const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  books: vi.fn(),
  notify: vi.fn(),
  revalidate: vi.fn(),
}));

vi.mock('../../../../_helpers/auth', () => ({
  getCurrentUser: mocks.auth,
  getSupabaseClient: async () => ({ from: mocks.books }),
}));
vi.mock('../../../../_helpers/bookDeletion', () => ({
  removeDeletedBookNotifications: mocks.notify,
}));
vi.mock('@/shared/lib/cache/revalidateBookInfoPages', () => ({
  revalidateBookInfoPages: mocks.revalidate,
}));

const isbn = '9788936434267';
const wish = {
  id: 'wish-id',
  updated_at: '2026-12-10T00:00:00.000Z',
  start_date: null,
  completed_date: null,
  completed_year: null,
  rating: null,
  one_line_review: null,
  tags: null,
  personal_memo: null,
  book_memos: null as { memo: string } | null,
};

const remove = () =>
  DELETE(new Request('http://localhost/api/books/info/example/wishlist'), {
    params: Promise.resolve({ isbn }),
  });

const setWishlist = (rows: (typeof wish)[]) => {
  const read = {
    select: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    then: (resolve: (result: { data: typeof rows; error: null }) => void) =>
      resolve({ data: rows, error: null }),
  };
  mocks.books.mockReturnValueOnce(read);
  return read;
};

const setDeleted = (rows: { id: string }[]) => {
  const deletion = {
    delete: vi.fn().mockReturnThis(),
    eq: vi.fn().mockReturnThis(),
    or: vi.fn().mockReturnThis(),
    select: vi.fn().mockResolvedValue({ data: rows, error: null }),
  };
  mocks.books.mockReturnValueOnce(deletion);
  return deletion;
};

beforeEach(() => {
  vi.resetAllMocks();
  mocks.auth.mockResolvedValue({ user: { id: 'viewer' }, error: null });
});

it('같은 ISBN의 내 읽고 싶어요만 해제하고 기존 알림을 정리한다', async () => {
  const repeatedWish = { ...wish, id: 'duplicate-wish-id' };
  const read = setWishlist([wish, repeatedWish]);
  const deletion = setDeleted([{ id: wish.id }, { id: repeatedWish.id }]);

  const response = await remove();

  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ isWishlisted: false });
  const scope = [
    ['user_id', 'viewer'],
    ['isbn', isbn],
    ['status', 'want_to_read'],
  ];
  expect(read.eq.mock.calls).toEqual(scope);
  expect(deletion.eq.mock.calls).toEqual(scope);
  expect(deletion.or).toHaveBeenCalledWith(
    `and(id.eq."${wish.id}",updated_at.eq."${wish.updated_at}"),and(id.eq."${repeatedWish.id}",updated_at.eq."${wish.updated_at}")`
  );
  expect(mocks.notify).toHaveBeenCalledWith([wish.id, repeatedWish.id]);
  expect(mocks.revalidate).toHaveBeenCalledOnce();
});

it('메모가 있는 책은 해제 동작으로 지우지 않는다', async () => {
  setWishlist([{ ...wish, book_memos: { memo: '남겨 둔 메모' } }]);

  expect((await remove()).status).toBe(409);
  expect(mocks.books).toHaveBeenCalledOnce();
  expect(mocks.notify).not.toHaveBeenCalled();
});

it('조회한 뒤 상태나 기록이 바뀐 행을 삭제하지 못하면 충돌로 답한다', async () => {
  setWishlist([wish]);
  setDeleted([]);

  expect((await remove()).status).toBe(409);
  expect(mocks.notify).not.toHaveBeenCalled();
});

it('이미 해제된 책은 성공으로 답한다', async () => {
  setWishlist([]);

  const response = await remove();

  expect(response.status).toBe(200);
  expect(await response.json()).toEqual({ isWishlisted: false });
  expect(mocks.books).toHaveBeenCalledOnce();
});

it('비로그인 요청은 책을 조회하기 전에 거절한다', async () => {
  mocks.auth.mockResolvedValue({
    user: null,
    error: new Response(null, { status: 401 }),
  });

  expect((await remove()).status).toBe(401);
  expect(mocks.books).not.toHaveBeenCalled();
});

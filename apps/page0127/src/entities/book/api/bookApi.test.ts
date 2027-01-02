import { expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  changed: vi.fn(),
  patch: vi.fn().mockResolvedValue({ data: {} }),
  remove: vi.fn().mockResolvedValue({}),
  loaded: vi.fn(),
  post: vi.fn().mockResolvedValue({ status: 201, data: { id: 'saved' } }),
  get: vi.fn().mockResolvedValue({ data: [] }),
}));
vi.mock('@/shared/lib/libraryRevision', () => ({
  markLibraryChanged: mocks.changed,
}));
vi.mock('@/shared/api/client', () => {
  mocks.loaded();
  return {
    apiClient: {
      post: mocks.post,
      get: mocks.get,
      patch: mocks.patch,
      delete: mocks.remove,
    },
  };
});
it('공개 화면에서 책과 검색 모듈을 읽어도 첫 API 요청 전에는 HTTP 클라이언트를 만들지 않는다', async () => {
  const { bookApi } = await import('./bookApi');
  const { userApi } = await import('@/entities/user/api/userApi');
  expect(mocks.loaded).not.toHaveBeenCalled();
  const form = {
    isbn: '123',
    title: '테스트',
    status: 'completed',
  } as Parameters<typeof bookApi.savePreviewBook>[0];
  expect(await bookApi.savePreviewBook(form)).toEqual({
    book: { id: 'saved' },
    changed: true,
  });
  expect(mocks.post).toHaveBeenCalledWith('/books', form, {
    params: { saveOnce: '1' },
  });
  await userApi.searchUsers('reader');
  expect(mocks.get).toHaveBeenCalledWith(expect.any(String), {
    params: { q: 'reader' },
  });
  expect(mocks.loaded).toHaveBeenCalledTimes(1);
});

it('추가·수정·삭제 성공만 알리고 저장 실패와 중복 등록, 자동 책등 보완은 건너뛴다', async () => {
  const { bookApi } = await import('./bookApi');
  const book = { isbn: '1', title: '한 권', status: 'completed' } as Parameters<
    typeof bookApi.createBook
  >[0];
  mocks.changed.mockClear();
  mocks.post.mockResolvedValueOnce({ status: 200, data: {} });
  await bookApi.savePreviewBook(book);
  await bookApi.updateBook('1', { spine_image: 'spine.jpg' });
  mocks.patch.mockRejectedValueOnce(new Error('failed'));
  await expect(bookApi.updateBook('1', { title: '수정' })).rejects.toThrow();
  expect(mocks.changed).not.toHaveBeenCalled();
  await bookApi.createBook(book);
  await bookApi.updateBook('1', { title: '수정' });
  await bookApi.deleteBook('1');
  await bookApi.removeFromWishlist('1');
  expect(mocks.changed).toHaveBeenCalledTimes(4);
});

import { expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  loaded: vi.fn(),
  post: vi.fn().mockResolvedValue({ status: 201, data: { id: 'saved' } }),
  get: vi.fn().mockResolvedValue({ data: [] }),
}));
vi.mock('@/shared/api/client', () => {
  mocks.loaded();
  return { apiClient: { post: mocks.post, get: mocks.get } };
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

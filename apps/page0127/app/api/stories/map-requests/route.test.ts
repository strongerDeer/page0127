import { beforeEach, describe, expect, it, vi } from 'vitest';

import { GET, POST } from './route';

const mocks = vi.hoisted(() => ({
  select: vi.fn(),
  insert: vi.fn(),
  auth: vi.fn(),
  detail: vi.fn(),
}));
vi.mock('../../_helpers/auth', () => ({ getCurrentUser: mocks.auth }));
vi.mock('@/shared/config/supabase/admin', () => ({
  createAdminClient: () => ({
    from: () => ({ select: mocks.select, insert: mocks.insert }),
  }),
}));
vi.mock('@/shared/api/book-provider', () => ({
  getBookProvider: () => ({ getByIsbn: mocks.detail }),
}));
const submit = (data: unknown) =>
  POST(
    new Request('http://localhost/api/stories/map-requests', {
      method: 'POST',
      body: JSON.stringify(data),
    })
  );
const isbn = '9788937460050';
const book = {
  isbn,
  title: '동물농장',
  author: '조지 오웰',
  publisher: '민음사',
};
beforeEach(() => {
  vi.clearAllMocks();
  mocks.auth.mockResolvedValue({ user: { id: 'reader' }, error: null });
  mocks.detail.mockResolvedValue(book);
  mocks.insert.mockResolvedValue({ error: null });
});
describe('인물관계도 신청 API', () => {
  it('로그인한 회원과 서점에서 확인한 책 정보만 저장한다', async () => {
    const res = await submit({ isbn, title: '다른 책', user_id: 'other' });
    expect(res.status).toBe(201);
    expect(mocks.detail).toHaveBeenCalledWith(isbn);
    expect(mocks.insert).toHaveBeenCalledWith({ user_id: 'reader', ...book });
  });
  it('비회원과 체험 계정 신청은 저장하지 않는다', async () => {
    mocks.auth.mockResolvedValue({
      user: null,
      error: new Response(null, { status: 401 }),
    });
    expect((await submit(book)).status).toBe(401);
    mocks.auth.mockResolvedValue({
      user: { id: 'demo', app_metadata: { demo: true } },
      error: null,
    });
    expect((await submit(book)).status).toBe(403);
    expect(mocks.detail).not.toHaveBeenCalled();
    expect(mocks.insert).not.toHaveBeenCalled();
  });
  it('ISBN이 없거나 잘못된 경우 조회하지 않는다', async () => {
    for (const body of [
      { title: '동물농장' },
      { isbn: '9788937460052' },
      null,
    ]) {
      expect((await submit(body)).status).toBe(400);
    }
    expect(mocks.detail).not.toHaveBeenCalled();
  });
  it('조회한 책의 ISBN이 다르면 저장하지 않는다', async () => {
    mocks.detail.mockResolvedValue({ ...book, isbn: '9788937460449' });
    expect((await submit(book)).status).toBe(404);
    expect(mocks.insert).not.toHaveBeenCalled();
  });
  it('중복 신청은 성공과 구분해 안내한다', async () => {
    mocks.insert.mockResolvedValue({ error: { code: '23505' } });
    expect(await (await submit(book)).json()).toEqual({ duplicate: true });
  });
});

describe('내 인물관계도 신청 목록', () => {
  it('인증 전에는 목록을 조회하지 않는다', async () => {
    mocks.auth.mockResolvedValue({
      user: null,
      error: new Response(null, { status: 401 }),
    });
    expect((await GET()).status).toBe(401);
    expect(mocks.select).not.toHaveBeenCalled();
  });
  it('로그인한 회원의 신청 내역만 최신순으로 가져오며 캐시하지 않는다', async () => {
    const rows = [
      { ...book, created_at: '2026-12-15', status: 'ready', slug: 'farm' },
    ];
    const query = {
      eq: vi.fn().mockReturnThis(),
      order: vi.fn().mockReturnThis(),
      range: vi.fn().mockResolvedValue({ data: rows, error: null }),
    };
    mocks.select.mockReturnValue(query);
    const response = await GET();
    expect(mocks.select).toHaveBeenCalledWith(
      'isbn,title,author,publisher,created_at,status,slug'
    );
    expect(query.eq).toHaveBeenCalledWith('user_id', 'reader');
    expect(query.order).toHaveBeenNthCalledWith(1, 'created_at', {
      ascending: false,
    });
    expect(response.headers.get('Cache-Control')).toBe('private, no-store');
    expect(await response.json()).toEqual(rows);
  });
  it('신청 도중 공개된 책은 중복 신청으로 처리하지 않는다', async () => {
    mocks.insert.mockResolvedValue({
      error: { message: 'map_already_published' },
    });
    expect((await submit(book)).status).toBe(409);
  });
});

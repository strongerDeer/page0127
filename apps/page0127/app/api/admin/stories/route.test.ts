import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  changeStoryKind,
  deleteStory,
  saveStory,
  uploadStoryImage,
} from '@/features/admin-stories/api/storyClient';

import { DELETE, GET, PATCH, POST, PUT } from './route';

import type { StoryInput } from '@/features/admin-stories/model/storyForm';

const { admin, adminUser, catalog, database, revalidate } = vi.hoisted(() => ({
  admin: vi.fn(),
  adminUser: vi.fn(),
  catalog: vi.fn(),
  database: vi.fn(),
  revalidate: vi.fn(),
}));

vi.mock('server-only', () => ({}));
vi.mock('@/shared/lib/admin/assertAdmin', () => ({
  assertAdmin: admin,
  getAdminUser: adminUser,
}));
vi.mock('@/entities/story/api/getRankingBooks', () => ({
  getRankingBooks: catalog,
}));
vi.mock('@/shared/config/supabase/admin', () => ({
  createAdminClient: database,
}));
vi.mock('@/shared/lib/cache/revalidateStoryPages', () => ({
  revalidateStoryPages: revalidate,
}));
vi.mock('@/shared/lib/seo/indexNow', () => ({ submitToIndexNow: vi.fn() }));
vi.mock('@/entities/book/api/ensureProviderCatalog', () => ({
  ensureProviderCatalog: vi.fn(),
}));
vi.mock('@/entities/story', () => ({ storyPath: vi.fn() }));

const id = '00000000-0000-4000-8000-000000000001';
const draft: StoryInput = {
  id,
  slug: 'draft',
  title: '글 수정',
  description: '',
  body: '수정한 본문',
  rating: 0,
  mapImage: null,
  mapCards: [],
  coverImage: null,
  coverPosition: '50% 50%',
  kind: 'info',
  charactersText: '',
  isPublished: false,
};
const url = 'https://example.org/api/admin/stories';

// 실제 편집기 요청을 Route Handler에 연결하고 DB와 관리자 세션만 대체한다.
beforeEach(() => {
  vi.resetAllMocks();
  vi.stubGlobal(
    'fetch',
    vi.fn(async (path: string, init: RequestInit) => {
      const req = new Request(new URL(path, url), init);
      const handlers = { POST, PATCH, DELETE, PUT };
      return handlers[req.method as keyof typeof handlers](req);
    })
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('책 이야기 편집기', () => {
  it('배포별 액션 ID 없이 수정한 글을 저장하고 공개 캐시를 갱신한다', async () => {
    const query = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi
        .fn()
        .mockResolvedValue({ data: { slug: 'draft', published_at: null } }),
      update: vi.fn().mockReturnThis(),
      single: vi.fn().mockResolvedValue({ data: { id } }),
    };
    database.mockReturnValue({ from: () => query });
    expect(await saveStory(draft)).toEqual({ ok: true, id });
    expect(fetch).toHaveBeenCalledWith(
      '/api/admin/stories',
      expect.objectContaining({ method: 'POST' })
    );
    expect(admin).toHaveBeenCalledOnce();
    expect(query.update).toHaveBeenCalledWith(
      expect.objectContaining({ body: draft.body, is_published: false })
    );
    expect(query.eq).toHaveBeenLastCalledWith('id', id);
    expect(revalidate).toHaveBeenCalledOnce();
  });

  it('삭제와 그림 업로드도 관리자 검사 후 처리한다', async () => {
    const query = {
      delete: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      select: vi.fn().mockResolvedValue({ data: [] }),
    };
    const upload = vi.fn().mockResolvedValue({ error: null });
    database.mockReturnValue({
      from: () => query,
      storage: {
        from: () => ({
          upload,
          getPublicUrl: () => ({
            data: { publicUrl: 'https://example.org/p.webp' },
          }),
        }),
      },
    });
    const form = new FormData();
    form.append('file', new File(['image'], 'p.webp', { type: 'image/webp' }));
    expect(await uploadStoryImage(form)).toEqual({
      ok: true,
      url: 'https://example.org/p.webp',
    });
    expect(upload).toHaveBeenCalledOnce();
    expect(await deleteStory(id)).toEqual({ ok: true, id });
    expect(query.eq).toHaveBeenCalledWith('id', id);
    expect(admin).toHaveBeenCalledTimes(2);
  });

  it('책 없이 전시 글을 저장하고 다시 편집할 수 있다', async () => {
    const query = {
      select: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({
        data: { slug: draft.slug, published_at: null },
      }),
      insert: vi.fn().mockReturnThis(),
      update: vi.fn().mockReturnThis(),
      single: vi.fn().mockResolvedValue({ data: { id } }),
    };
    database.mockReturnValue({ from: () => query });
    expect(
      await saveStory({ ...draft, id: undefined, kind: 'exhibition' })
    ).toEqual({
      ok: true,
      id,
    });
    expect(await saveStory({ ...draft, kind: 'exhibition' })).toEqual({
      ok: true,
      id,
    });
    const fields = expect.objectContaining({
      kind: 'exhibition',
      book_id: null,
      is_review: false,
    });
    expect(query.insert).toHaveBeenCalledWith(fields);
    expect(query.update).toHaveBeenCalledWith(fields);
  });

  it('분류만 저장하면 대상과 기존 분류를 대조하고 공개 캐시를 갱신한다', async () => {
    const query = {
      update: vi.fn().mockReturnThis(),
      eq: vi.fn().mockReturnThis(),
      select: vi.fn().mockReturnThis(),
      maybeSingle: vi.fn().mockResolvedValue({ data: { id } }),
    };
    database.mockReturnValue({ from: () => query });
    expect(await changeStoryKind(id, 'info', 'exhibition')).toEqual({
      ok: true,
      id,
    });
    expect(admin).toHaveBeenCalledOnce();
    expect(query.update).toHaveBeenCalledWith({
      kind: 'exhibition',
      is_review: false,
    });
    expect(query.eq.mock.calls).toEqual([
      ['id', id],
      ['kind', 'info'],
    ]);
    expect(revalidate).toHaveBeenCalledOnce();

    query.maybeSingle.mockResolvedValue({ data: null });
    expect((await changeStoryKind(id, 'info', 'exhibition')).ok).toBe(false);
    expect(revalidate).toHaveBeenCalledOnce();
  });

  it('분류만 저장하는 요청도 출처·분류 값·관리자 권한을 확인한다', async () => {
    const headers = { 'x-story-editor': '1' };
    const body = { id, previousKind: 'info', kind: 'exhibition' };
    const foreign = new Request(url, {
      method: 'PATCH',
      headers: { ...headers, 'sec-fetch-site': 'cross-site' },
      body: JSON.stringify(body),
    });
    expect((await PATCH(foreign)).status).toBe(404);
    const invalid = new Request(url, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ ...body, kind: 'unknown' }),
    });
    expect((await PATCH(invalid)).status).toBe(400);
    expect(admin).not.toHaveBeenCalled();

    admin.mockRejectedValue(new Error('not found'));
    expect((await changeStoryKind(id, 'info', 'exhibition')).ok).toBe(false);
    expect(database).not.toHaveBeenCalled();
  });

  it('다른 출처에서 보낸 요청과 잘못된 본문을 거절한다', async () => {
    const headers = { 'x-story-editor': '1' };
    const foreign = new Request(url, {
      method: 'POST',
      headers: { ...headers, 'sec-fetch-site': 'cross-site' },
      body: JSON.stringify(draft),
    });
    expect((await POST(foreign)).status).toBe(404);
    expect(
      (await POST(new Request(url, { method: 'POST', headers, body: '{}' })))
        .status
    ).toBe(400);
    expect(database).not.toHaveBeenCalled();
  });

  it('권한 확인이 실패하면 저장하지 않는다', async () => {
    admin.mockRejectedValue(new Error('not found'));
    expect((await saveStory(draft)).ok).toBe(false);
    expect(database).not.toHaveBeenCalled();
  });

  it('전송 실패를 편집기에 알리고 쓰기를 반복하지 않는다', async () => {
    vi.mocked(fetch).mockRejectedValue(new TypeError('offline'));
    expect(await saveStory(draft)).toMatchObject({
      ok: false,
      message: expect.any(String),
    });
    expect(fetch).toHaveBeenCalledOnce();
  });
});

it('관리자만 순위의 ISBN을 유효한 값으로 묶어서 읽을 수 있다', async () => {
  const isbn = '9780306406157';
  const request = (value: string) =>
    new Request(`${url}?rank-isbn=${value}`, {
      headers: { 'x-story-editor': '1', 'sec-fetch-site': 'same-origin' },
    });
  adminUser.mockResolvedValueOnce(null).mockResolvedValue({ id });
  catalog.mockResolvedValue([{ id, isbn, cover_image: null }]);
  expect((await GET(request(isbn))).status).toBe(404);
  expect((await GET(request('unknown'))).status).toBe(400);
  expect(catalog).not.toHaveBeenCalled();
  const response = await GET(request(`${isbn},${isbn}`));
  expect(await response.json()).toEqual([{ id, isbn, cover_image: null }]);
  expect(catalog).toHaveBeenCalledExactlyOnceWith([isbn]);
});

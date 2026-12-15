import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  deleteStory,
  saveStory,
  uploadStoryImage,
} from '@/features/admin-stories/api/storyClient';

import { DELETE, POST, PUT } from './route';

import type { StoryInput } from '@/features/admin-stories/model/storyForm';

const { admin, database, revalidate } = vi.hoisted(() => ({
  admin: vi.fn(),
  database: vi.fn(),
  revalidate: vi.fn(),
}));

vi.mock('server-only', () => ({}));
vi.mock('@/shared/lib/admin/assertAdmin', () => ({ assertAdmin: admin }));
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
      const handlers = { POST, DELETE, PUT };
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

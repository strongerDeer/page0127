import { beforeEach, expect, it, vi } from 'vitest';

import { POST } from './route';

const mocks = vi.hoisted(() => ({
  admin: vi.fn(),
  story: vi.fn(),
  sign: vi.fn(),
}));
vi.mock('@/shared/lib/admin/assertAdmin', () => ({
  getAdminUser: mocks.admin,
}));
vi.mock('@/shared/config/supabase/admin', () => ({
  createAdminClient: () => ({
    from: () => ({
      select: () => ({ eq: () => ({ maybeSingle: mocks.story }) }),
    }),
    storage: { from: () => ({ createSignedUploadUrl: mocks.sign }) },
  }),
}));

const storyId = 'dd88f854-a74b-47d8-84de-09d79624bcb1';
const reel = { storyId, type: 'video/mp4', size: 41_650_919 };
const upload = (body: object = reel, site = 'same-origin') =>
  POST(
    new Request('https://page0127.com', {
      method: 'POST',
      body: JSON.stringify(body),
      headers: { 'x-story-editor': '1', 'sec-fetch-site': site },
    })
  );

beforeEach(() => {
  vi.resetAllMocks();
  mocks.admin.mockResolvedValue({ id: 'admin' });
  mocks.story.mockResolvedValue({ data: { id: storyId }, error: null });
  mocks.sign.mockResolvedValue({
    data: { token: 'test-upload-token' },
    error: null,
  });
});

it('관리자의 기존 글에 한해서 MP4 업로드 링크를 발급한다', async () => {
  const response = await upload();
  expect(response.status).toBe(200);
  const { videoId, token } = await response.json();
  expect(token).toBe('test-upload-token');
  expect(mocks.sign).toHaveBeenCalledWith(`${storyId}/${videoId}.mp4`);
});

it('다른 출처와 비관리자 요청은 거절한다', async () => {
  expect((await upload(reel, 'cross-site')).status).toBe(404);
  mocks.admin.mockResolvedValue(null);
  expect((await upload()).status).toBe(404);
  expect(mocks.sign).not.toHaveBeenCalled();
});

it('지원하지 않는 파일과 크기 초과, 없는 글은 업로드를 시작하지 않는다', async () => {
  expect((await upload({ ...reel, type: 'video/webm' })).status).toBe(400);
  expect((await upload({ ...reel, size: 50_000_001 })).status).toBe(400);
  mocks.story.mockResolvedValue({ data: null, error: null });
  expect((await upload()).status).toBe(400);
  expect(mocks.sign).not.toHaveBeenCalled();
});

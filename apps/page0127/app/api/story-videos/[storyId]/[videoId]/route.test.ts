import { beforeEach, expect, it, vi } from 'vitest';

import { storyVideoMarker } from '@/entities/story/model/bodyVideo';

import { GET } from './route';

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
    storage: { from: () => ({ createSignedUrl: mocks.sign }) },
  }),
}));

const storyId = 'dd88f854-a74b-47d8-84de-09d79624bcb1';
const videoId = '2aa18c50-c173-4ecb-a652-23823be445a5';
const signedUrl = 'https://storage.example.com/video.mp4';
const marker = storyVideoMarker(storyId, videoId);
const readVideo = () =>
  GET(new Request('https://page0127.com'), {
    params: Promise.resolve({ storyId, videoId }),
  });

beforeEach(() => {
  vi.resetAllMocks();
  mocks.admin.mockResolvedValue(null);
  mocks.sign.mockResolvedValue({ data: { signedUrl }, error: null });
});

it('비공개 글과 공개 글에서 지운 영상의 링크를 익명에게 발급하지 않는다', async () => {
  mocks.story.mockResolvedValueOnce({
    data: { body: marker, is_published: false },
  });
  mocks.story.mockResolvedValueOnce({
    data: { body: '없음', is_published: true },
  });
  expect((await readVideo()).status).toBe(404);
  expect((await readVideo()).status).toBe(404);
  expect(mocks.sign).not.toHaveBeenCalled();
});

it('공개 글에 남아 있는 영상만 짧은 재생 링크로 보낸다', async () => {
  mocks.story.mockResolvedValue({
    data: { body: marker + '\r\n', is_published: true },
  });
  const response = await readVideo();
  expect(response.status).toBe(307);
  expect(response.headers.get('location')).toBe(signedUrl);
  expect(response.headers.get('cache-control')).toBe('private, no-store');
  expect(mocks.sign).toHaveBeenCalledWith(`${storyId}/${videoId}.mp4`, 300);
  expect(mocks.admin).not.toHaveBeenCalled();
});

it('관리자는 본문 저장 전 영상도 미리 볼 수 있다', async () => {
  mocks.admin.mockResolvedValue({ id: 'admin' });
  mocks.story.mockResolvedValue({ data: { body: '', is_published: false } });
  expect((await readVideo()).status).toBe(307);
});

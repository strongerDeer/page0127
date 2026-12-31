import { createClient } from '@/shared/config/supabase/client';

import {
  isStoryVideoId,
  isStoryVideoUpload,
  STORY_VIDEO_BUCKET,
  STORY_VIDEO_TYPE,
  storyVideoMarker,
  storyVideoPath,
} from '@/entities/story/model/bodyVideo';

import { captureStoryVideoPoster } from './captureStoryVideoPoster';

export async function uploadStoryVideoFile(storyId: string, file: File) {
  const type =
    !file.type && /\.mp4$/i.test(file.name) ? STORY_VIDEO_TYPE : file.type;
  if (!isStoryVideoUpload(file.size, type)) {
    throw new Error('50MB 이하 MP4 영상을 골라 주세요.');
  }
  const response = await fetch('/api/admin/stories/video-upload', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-story-editor': '1',
    },
    body: JSON.stringify({ storyId, size: file.size, type }),
  });
  const data = await response.json().catch(() => null);
  if (
    !response.ok ||
    !isStoryVideoId(data?.videoId) ||
    typeof data.token !== 'string'
  ) {
    throw new Error(data?.message ?? '영상 업로드를 시작하지 못했어요.');
  }

  const videoId = data.videoId;
  const poster = captureStoryVideoPoster(file, videoId).catch(() => null);
  const { error } = await createClient()
    .storage.from(STORY_VIDEO_BUCKET)
    .uploadToSignedUrl(storyVideoPath(storyId, videoId), data.token, file, {
      contentType: type,
      cacheControl: '0',
      upsert: false,
    });
  if (error) throw new Error('영상을 올리지 못했어요. 다시 시도해 주세요.');
  return { marker: storyVideoMarker(storyId, videoId), poster: await poster };
}

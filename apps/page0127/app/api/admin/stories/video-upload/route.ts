import { createAdminClient } from '@/shared/config/supabase/admin';
import { getAdminUser } from '@/shared/lib/admin/assertAdmin';

import {
  isStoryVideoId,
  isStoryVideoUpload,
  STORY_VIDEO_BUCKET,
  storyVideoPath,
} from '@/entities/story/model/bodyVideo';

const problem = (message: string, status: number) =>
  Response.json({ message }, { status });

export async function POST(request: Request) {
  const site = request.headers.get('sec-fetch-site');
  if (
    request.headers.get('x-story-editor') !== '1' ||
    (site && site !== 'same-origin') ||
    !(await getAdminUser())
  ) {
    return new Response(null, { status: 404 });
  }

  const input = await request.json().catch(() => null);
  if (!isStoryVideoId(input?.storyId)) {
    return problem('글을 먼저 저장해 주세요.', 400);
  }
  if (!isStoryVideoUpload(input.size, input.type)) {
    return problem('50MB 이하 MP4 영상을 골라 주세요.', 400);
  }

  const supabase = createAdminClient();
  const { data: story, error } = await supabase
    .from('stories')
    .select('id')
    .eq('id', input.storyId)
    .maybeSingle();
  if (error) return problem('글을 확인하지 못했어요.', 503);
  if (!story) return problem('저장된 글을 찾지 못했어요.', 400);

  const videoId = crypto.randomUUID();
  const { data, error: uploadError } = await supabase.storage
    .from(STORY_VIDEO_BUCKET)
    .createSignedUploadUrl(storyVideoPath(story.id, videoId));
  if (uploadError || !data) {
    return problem('영상 업로드를 시작하지 못했어요. 다시 시도해 주세요.', 503);
  }
  return Response.json(
    { videoId, token: data.token },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}

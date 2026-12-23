import { createAdminClient } from '@/shared/config/supabase/admin';
import { getAdminUser } from '@/shared/lib/admin/assertAdmin';

import {
  isStoryVideoId,
  STORY_VIDEO_BUCKET,
  storyVideoMarker,
  storyVideoPath,
} from '@/entities/story/model/bodyVideo';

const headers = {
  'Cache-Control': 'private, no-store',
  'Referrer-Policy': 'no-referrer',
};
const missing = () => new Response(null, { status: 404, headers });

export async function GET(
  _request: Request,
  context: { params: Promise<{ storyId: string; videoId: string }> }
) {
  const { storyId, videoId } = await context.params;
  if (!isStoryVideoId(storyId) || !isStoryVideoId(videoId)) return missing();

  const supabase = createAdminClient();
  const { data: story, error } = await supabase
    .from('stories')
    .select('body, is_published')
    .eq('id', storyId)
    .maybeSingle();
  if (error || !story) return missing();

  const marker = storyVideoMarker(storyId, videoId);
  const publicVideo =
    story.is_published &&
    typeof story.body === 'string' &&
    story.body.split(/\r?\n/).includes(marker);
  // An administrator can preview a new upload before saving its marker.
  if (!publicVideo && !(await getAdminUser())) return missing();

  const { data, error: storageError } = await supabase.storage
    .from(STORY_VIDEO_BUCKET)
    .createSignedUrl(storyVideoPath(storyId, videoId), 300);
  if (storageError || !data) return missing();

  return new Response(null, {
    status: 307,
    headers: { ...headers, Location: data.signedUrl },
  });
}

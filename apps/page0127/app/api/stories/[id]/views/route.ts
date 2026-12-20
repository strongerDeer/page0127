import { createAdminClient } from '@/shared/config/supabase/admin';

import { isBotUserAgent } from '../../../_helpers/rumBeacon';

const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;
const skip = () => new Response(null, { status: 204 });

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const h = request.headers;
  if (
    process.env.VERCEL_ENV === 'preview' ||
    isBotUserAgent(h.get('user-agent')) ||
    h.has('next-router-prefetch') ||
    h.has('rsc') ||
    /prefetch|prerender/i.test(
      [h.get('purpose'), h.get('sec-purpose')].join(' ')
    ) ||
    (h.has('sec-fetch-site') && h.get('sec-fetch-site') !== 'same-origin') ||
    h.get('origin') !== new URL(request.url).origin
  )
    return skip();
  const { id } = await params;
  const event = h.get('x-story-view');
  if (!uuid.test(id) || !event || !uuid.test(event)) return skip();
  try {
    const { error } = await createAdminClient().rpc('record_story_view', {
      p_story_id: id,
      p_event_id: event,
    });
    if (!error) return skip();
  } catch {
    /* 집계 장애는 글 열람과 분리한다. */
  }
  return new Response(null, { status: 503 });
}

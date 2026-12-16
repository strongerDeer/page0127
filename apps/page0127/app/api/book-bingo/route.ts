import { createAdminClient } from '@/shared/config/supabase/admin';
import { getAdminEmails, isAdminEmail } from '@/shared/lib/admin/config';
import { getCurrentUser } from '@/shared/lib/auth/getCurrentUser';
import { isDemoUser } from '@/shared/lib/demo/demoAccount';

import { parseEvent, visitorHash } from '@/entities/reader-bingo/analytics';
import { BINGO_COOKIE } from '@/entities/reader-bingo/moments';

import type { NextRequest } from 'next/server';

export async function POST(request: NextRequest) {
  if (
    request.headers.get('sec-fetch-site') === 'cross-site' ||
    request.headers.get('content-type') !== 'application/json'
  )
    return new Response(null, { status: 403 });
  const visitor = visitorHash(request.cookies.get(BINGO_COOKIE)?.value);
  const event = parseEvent(await request.json().catch(() => null));
  if (!visitor || !event) return new Response(null, { status: 400 });
  const user = await getCurrentUser();
  if (isDemoUser(user) || isAdminEmail(user?.email, getAdminEmails()))
    return new Response(null, { status: 204 });
  const { error } = await createAdminClient().rpc('record_bingo_event', {
    p_version: event.version,
    p_visitor: visitor,
    p_guest: !user,
    p_source: event.source,
    p_post: event.post,
    p_selection: event.selection,
    p_revision: event.revision,
    p_download: event.download,
  });
  if (error) {
    console.error('[bingo] 집계 실패', error.code);
    return new Response(null, { status: 503 });
  }
  return new Response(null, { status: 204 });
}

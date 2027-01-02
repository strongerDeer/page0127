import { createClient } from '@/shared/config/supabase/server';

import { parseLibraryProgress } from '@/entities/profile/model/libraryProgress';

const headers = { 'Cache-Control': 'private, no-store', Vary: 'Cookie' };

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ ownerId: string }> }
) {
  const { ownerId } = await params;
  if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(ownerId))
    return Response.json(null, { status: 404, headers });

  const client = await createClient();
  const { data, error } = await client.rpc('get_library_progress', {
    p_owner: ownerId,
  });
  return Response.json(error ? null : parseLibraryProgress(data), {
    status: error ? 503 : 200,
    headers,
  });
}

import { createAdminClient } from '@/shared/config/supabase/admin';
import { getCurrentUser } from '@/shared/lib/auth/getCurrentUser';

import { canReadPrivateLibrary } from '@/entities/profile/api/getLibraryAccess';

import { getRoomSnapshot } from '@/features/growing-library/api/getRoomSnapshot';
import { canViewGrowingLibrary } from '@/features/growing-library/api/roomAccess';
import { ROOM_SNAPSHOT_BUCKET, roomSnapshotPath } from '@/features/growing-library/model/roomSnapshot';

const headers = { 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' };

export const GET = async (
  request: Request,
  { params }: { params: Promise<{ kind: string; ownerId: string }> }
) => {
  const { kind, ownerId } = await params;
  const notFound = () => new Response(null, { status: 404, headers });
  if (kind !== 'thumb' && kind !== 'wide') return notFound();
  if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(ownerId)) return notFound();

  const [viewable, viewer] = await Promise.all([
    canReadPrivateLibrary(ownerId),
    getCurrentUser(),
  ]);
  if (!viewable || !(await canViewGrowingLibrary(viewer))) return notFound();

  const { urls } = await getRoomSnapshot(ownerId);
  const version = new URL(request.url).searchParams.get('v');
  if (!version || !urls?.[kind].endsWith(`?v=${version}`)) return notFound();

  const { data, error } = await createAdminClient().storage
    .from(ROOM_SNAPSHOT_BUCKET).download(roomSnapshotPath(ownerId, kind), { cacheNonce: version });
  if (error || !data || !['image/webp', 'image/jpeg'].includes(data.type)) return notFound();
  return new Response(data, { headers: { ...headers, 'Content-Type': data.type } });
};

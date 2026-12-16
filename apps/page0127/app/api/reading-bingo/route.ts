import { createClient } from '@/shared/config/supabase/server';
import { getCurrentUser } from '@/shared/lib/auth/getCurrentUser';
import { isDemoUser } from '@/shared/lib/demo/demoAccount';

import { parseGame } from '@/widgets/library/bingo/board';

const edition = 2027;
const reply = (data: unknown, status = 200) =>
  Response.json(data, {
    status,
    headers: { 'Cache-Control': 'private, no-store' },
  });

// The owner header only guards against a stale tab after switching accounts.
// Both the actual query and RLS are scoped to the authenticated session.
async function reader(request: Request) {
  const user = await getCurrentUser();
  return user && user.id === request.headers.get('x-bingo-owner') ? user : null;
}

export async function GET(request: Request) {
  const user = await reader(request);
  if (!user) return reply(null, 403);
  if (isDemoUser(user)) return reply({ demo: true });
  const db = await createClient();
  const { data, error } = await db
    .from('reading_bingo_games')
    .select('game,revision')
    .eq('user_id', user.id)
    .eq('edition', edition)
    .maybeSingle();
  if (error) return reply(null, 503);
  return reply(data ?? { revision: 0, game: null });
}

export async function PUT(request: Request) {
  if (
    request.headers.get('sec-fetch-site') === 'cross-site' ||
    request.headers.get('content-type') !== 'application/json'
  )
    return reply(null, 403);
  const user = await reader(request);
  if (!user || isDemoUser(user)) return reply(null, 403);
  const body = await request.json().catch(() => null);
  const base = body?.revision;
  const game = parseGame(body?.game);
  if (!game || !Number.isSafeInteger(base) || base < 0 || base >= 2147483647)
    return reply(null, 400);
  const db = await createClient();
  const table = db.from('reading_bingo_games');
  const changes = { game, revision: base + 1 };
  const query =
    base === 0
      ? table.insert({ ...changes, user_id: user.id, edition })
      : table
          .update(changes)
          .eq('user_id', user.id)
          .eq('edition', edition)
          .eq('revision', base);
  const { data, error } = await query.select('revision').maybeSingle();
  if (error && error.code !== '23505') return reply(null, 503);
  return data ? reply(data) : reply(null, 409);
}

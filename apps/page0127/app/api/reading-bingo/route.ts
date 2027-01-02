import { isDeepStrictEqual } from 'node:util';

import { createClient } from '@/shared/config/supabase/server';
import { getCurrentUser } from '@/shared/lib/auth/getCurrentUser';
import { isDemoUser } from '@/shared/lib/demo/demoAccount';

import { getMyBooks } from '@/entities/book/api/getMyBooks';

import {
  playingKeys,
  syncCompletions,
  verifyMarks,
} from '@/widgets/library/bingo/autoFill';
import {
  type Board,
  type Game,
  parseGame,
  score,
} from '@/widgets/library/bingo/board';
import { bingoSlot } from '@/widgets/library/bingo/edition';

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

const HISTORY_LIMIT = 30;

function samePlacement(before: Board, after: Board) {
  const placement = (board: Board) =>
    board.map((tile) => tile && { ...tile, read: false });
  return isDeepStrictEqual(placement(before), placement(after));
}

async function allowsChallengeUpdate(
  previous: Game | null,
  game: Game,
  owner: string
) {
  const before = previous?.challenge;
  const started = previous?.missions?.challenge?.startedOn;
  if (!before || !started || !previous?.auto?.queues.challenge) return true;
  const after = game.challenge;
  if (!after) return false;
  const nextMission = game.missions?.challenge;
  if (!game.auto?.queues.challenge) {
    if (game.mode !== 'challenge') {
      // An old win lost a mark while a free board was active. Only allow
      // the empty draft produced by reconciliation, never an edited stage.
      return (
        score(before).wins.length >= Math.sqrt(before.length) &&
        !nextMission &&
        after.length === 9 &&
        after.every((tile) => !tile) &&
        playingKeys(game).length === 1
      );
    }
    // Starting over reopens an ordinary first-stage draft.
    if (
      !nextMission &&
      after.length === 9 &&
      after.every((tile) => !tile || (!tile.read && !tile.pinned))
    )
      return true;
    // Completing the goal opens the next stage as an editable draft.
    const size = Math.sqrt(before.length);
    return (
      after.length === (size + 1) ** 2 && score(before).wins.length >= size
    );
  }
  if (
    nextMission?.startedOn !== started ||
    nextMission?.countsFrom !== previous.missions?.challenge?.countsFrom ||
    after.length !== before.length
  )
    return false;
  if (samePlacement(before, after)) return true;
  // A stale editor must not replace books or change pins. The only placement
  // changes on the same started stage are reconciled from real completions.
  const library = await getMyBooks(owner);
  const expected = syncCompletions(
    verifyMarks(previous, library, owner),
    library,
    owner
  );
  return samePlacement(expected.challenge!, after);
}

export async function GET(request: Request) {
  const user = await reader(request);
  if (!user) return reply(null, 403);
  const edition = bingoSlot;
  if (isDemoUser(user)) return reply({ demo: true, edition, history: [] });
  const db = await createClient();
  const [snapshot, history] = await Promise.all([
    db
      .from('reading_bingo_games')
      .select('game,revision')
      .eq('user_id', user.id)
      .eq('edition', edition)
      .maybeSingle(),
    db
      .from('reading_bingo_history')
      .select('id,board_key,size,started_on,finished_on,board')
      .eq('user_id', user.id)
      .order('finished_on', { ascending: false })
      .order('id', { ascending: false })
      .limit(HISTORY_LIMIT),
  ]);
  if (snapshot.error || history.error) return reply(null, 503);
  return reply({
    edition,
    history: history.data ?? [],
    ...(snapshot.data ?? { revision: 0, game: null }),
  });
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
  // An old tab may still send last year's edition. Ask it to reload.
  if (!Number.isInteger(body?.edition)) return reply(null, 400);
  const edition = bingoSlot;
  if (body.edition !== edition) return reply(null, 409);
  const base = body?.revision;
  const game = parseGame(body?.game);
  if (!game || !Number.isSafeInteger(base) || base < 0 || base >= 2147483647)
    return reply(null, 400);
  // An older tab may still try to enroll another size or mode in parallel.
  if (playingKeys(game).length > 1) return reply(null, 409);
  const db = await createClient();
  const table = db.from('reading_bingo_games');
  if (base > 0) {
    const { data: previous, error } = await table
      .select('revision,game')
      .eq('user_id', user.id)
      .eq('edition', edition)
      .maybeSingle();
    if (error) return reply(null, 503);
    if (!previous || previous.revision !== base) {
      if (
        game.auto &&
        previous &&
        previous.revision > base &&
        isDeepStrictEqual(parseGame(previous.game), game)
      )
        return reply({ revision: previous.revision });
      return reply(null, 409);
    }
    if (!(await allowsChallengeUpdate(parseGame(previous.game), game, user.id)))
      return reply(null, 409);
  }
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
  if (error?.code === '23514') return reply(null, 409);
  if (error && error.code !== '23505') return reply(null, 503);
  if (data) return reply(data);
  // The book endpoint may have applied this exact completion while the board was open.
  if (game.auto) {
    const { data: latest } = await db
      .from('reading_bingo_games')
      .select('revision,game')
      .eq('user_id', user.id)
      .eq('edition', edition)
      .maybeSingle();
    if (
      latest &&
      latest.revision > base &&
      isDeepStrictEqual(parseGame(latest.game), game)
    )
      return reply({ revision: latest.revision });
  }
  return reply(null, 409);
}

import { getCompletedYear } from '@/entities/book/model/completedWhen';

import {
  type CompletionRow,
  syncCompletions,
} from '@/widgets/library/bingo/autoFill';
import { parseGame } from '@/widgets/library/bingo/board';
import { bingoCalendar, firstEdition } from '@/widgets/library/bingo/edition';

import type { getSupabaseClient } from './auth';

// Called only after the book write succeeds. A failed game write must never make
// the reader retry a committed book. Opening the board also reconciles the library.
export async function syncBingoRegistration(
  db: Awaited<ReturnType<typeof getSupabaseClient>>,
  owner: string,
  rows: CompletionRow[]
) {
  try {
    const { currentYear: edition } = bingoCalendar(new Date());
    if (edition < firstEdition) return;
    if (
      !rows.some(
        (b) =>
          b.user_id === owner &&
          b.status === 'completed' &&
          !b.is_masked &&
          getCompletedYear(b) === edition
      )
    )
      return;
    for (let attempt = 0; attempt < 3; attempt++) {
      const { data, error } = await db
        .from('reading_bingo_games')
        .select('revision,game')
        .eq('user_id', owner)
        .eq('edition', edition)
        .not('game->auto', 'is', null)
        .maybeSingle();
      if (error) throw error;
      if (!data) return;
      const game = parseGame(data.game);
      if (!game?.auto) return;
      const next = syncCompletions(game, rows, owner, edition, 'registration');
      if (next === game) return;
      const result = await db
        .from('reading_bingo_games')
        .update({ game: next, revision: data.revision + 1 })
        .eq('user_id', owner)
        .eq('edition', edition)
        .eq('revision', data.revision)
        .select('revision')
        .maybeSingle();
      if (result.error) throw result.error;
      if (result.data) return;
      // Concurrent phone/desktop edit. Re-read and only apply unseen registrations.
    }
    console.warn('[reading-bingo] 동시 수정으로 자동 채우기 지연');
  } catch {
    console.warn('[reading-bingo] 완독 반영 실패, 다음 조회 때 다시 시도');
  }
}

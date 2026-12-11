// Run from the repository root with the target environment's server credentials.
// See the reviewed migration in supabase/migrations before running with --apply.
import { createClient } from '@supabase/supabase-js';
import { createServer } from 'vite';

const apply = process.argv.includes('--apply');
const { NEXT_PUBLIC_SUPABASE_URL: url, SUPABASE_SERVICE_ROLE_KEY: key } =
  process.env;
if (!url || !key) {
  throw new Error('Set the target Supabase URL and service-role key in the environment.');
}

const admin = createClient(url, key, { auth: { persistSession: false } });
const loader = await createServer({
  configFile: false,
  server: { middlewareMode: true, hmr: false, watch: null },
  appType: 'custom',
});
const pageSize = 500;
const totals = { scanned: 0, existing: 0, noLegacy: 0, eligible: 0, inserted: 0 };
let failures = 0;

try {
  const [
    { readLegacyRoomAppearance },
    { eligibleRoomDecor },
    { dedupeReadings },
  ] = await Promise.all([
    loader.ssrLoadModule('/apps/page0127/src/features/growing-library/model/roomAppearance.ts'),
    loader.ssrLoadModule('/apps/page0127/src/features/growing-library/model/roomDecor.ts'),
    loader.ssrLoadModule('/apps/page0127/src/entities/book/model/dedupeReadings.ts'),
  ]);

  let previousId;
  for (;;) {
    let query = admin.from('profiles').select('id').eq('is_test', true);
    if (previousId) query = query.gt('id', previousId);
    const { data: profiles, error } = await query.order('id').limit(pageSize);
    if (error) throw error;
    if (!profiles.length) break;
    previousId = profiles.at(-1).id;

    for (const { id } of profiles) {
      totals.scanned++;
      try {
        const stored = await admin.from('room_appearance').select('user_id').eq('user_id', id).maybeSingle();
        if (stored.error) throw stored.error;
        if (stored.data) {
          totals.existing++;
          continue;
        }
        const { data, error: authError } = await admin.auth.admin.getUserById(id);
        if (authError) throw authError;
        const legacy = readLegacyRoomAppearance(data.user?.user_metadata ?? {});
        if (!legacy) {
          totals.noLegacy++;
          continue;
        }

        const completed = [];
        for (let offset = 0; ; offset += pageSize) {
          const result = await admin
            .from('books')
            .select('id,user_id,isbn,status,category,completed_date,created_at,read_count,is_life_book')
            .eq('user_id', id)
            .eq('status', 'completed')
            .order('id')
            .range(offset, offset + pageSize - 1);
          if (result.error) throw result.error;
          completed.push(...result.data);
          if (result.data.length < pageSize) break;
        }

        const { style, avatar, avatarLook, decor } = legacy;
        totals.eligible++;
        if (apply) {
          const inserted = await admin
            .from('room_appearance')
            .upsert(
              {
                user_id: id,
                style,
                avatar,
                avatar_look: avatarLook,
                decor: eligibleRoomDecor(decor, dedupeReadings(completed)),
              },
              { onConflict: 'user_id', ignoreDuplicates: true }
            )
            .select('user_id');
          if (inserted.error) throw inserted.error;
          totals.inserted += inserted.data.length;
        }
      } catch (error) {
        failures++;
        console.error('Room appearance migration failed for a test profile:', error?.code ?? 'unknown');
      }
    }
  }
  console.log({ mode: apply ? 'apply' : 'dry-run', ...totals, failures });
  if (failures) process.exitCode = 1;
} finally {
  await loader.close();
}

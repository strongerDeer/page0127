import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, expect, it } from 'vitest';

const db = new PGlite();
const owner = '00000000-0000-0000-0000-000000000001';
const author = '00000000-0000-0000-0000-000000000002';
const visitor = '00000000-0000-0000-0000-000000000003';
const publicNote = '00000000-0000-0000-0000-000000000011';
const privateNote = '00000000-0000-0000-0000-000000000012';
const firstUnreadNote = '00000000-0000-0000-0000-000000000013';
const nextUnreadNote = '00000000-0000-0000-0000-000000000014';
const legacyUnpinnedNote = '00000000-0000-0000-0000-000000000015';

const migrate = (name: string) =>
  db.exec(
    readFileSync(
      new URL(`../../../../../../supabase/migrations/${name}`, import.meta.url),
      'utf8'
    )
  );

const asUser = async <T>(id: string, query: () => Promise<T>) => {
  await db.exec('SET ROLE authenticated');
  try {
    await db.query(`SELECT set_config('request.jwt.claim.sub', $1, false)`, [
      id,
    ]);
    return await query();
  } finally {
    await db.exec('RESET ROLE');
  }
};

const readNotes = async (id: string, roomId = owner) => {
  const { rows } = await asUser(id, () =>
    db.query<{ id: string; is_public: boolean; window_slot: number | null }>(
      'SELECT id, is_public, window_slot FROM public.library_guestbook_entries WHERE room_owner_id = $1 ORDER BY id',
      [roomId]
    )
  );
  return rows;
};

beforeAll(async () => {
  await db.exec(`
    CREATE ROLE anon;
    CREATE ROLE authenticated;
    CREATE SCHEMA auth;
    GRANT USAGE ON SCHEMA auth TO authenticated;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS
      $$ SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    CREATE TABLE public.profiles (
      id uuid PRIMARY KEY,
      onboarded_at timestamptz NOT NULL DEFAULT now(),
      is_demo boolean NOT NULL DEFAULT false
    );
    GRANT SELECT ON public.profiles TO authenticated;
    INSERT INTO public.profiles (id) VALUES ('${owner}'), ('${author}'), ('${visitor}');
  `);

  await migrate('20261209000000_library_guestbook.sql');
  await asUser(author, () =>
    db.query('SELECT public.leave_library_guestbook_note($1, $2, $3)', [
      owner,
      publicNote,
      '기존에 공개로 남긴 쪽지',
    ])
  );
  await migrate('20261210000000_library_guestbook_visibility.sql');
  await asUser(visitor, () =>
    db.query('SELECT public.leave_library_guestbook_note($1, $2, $3, true)', [
      author,
      legacyUnpinnedNote,
      '기존 보드에서 뗀 쪽지',
    ])
  );
  await asUser(author, () =>
    db.query('SELECT public.set_library_guestbook_window_note($1, false)', [
      legacyUnpinnedNote,
    ])
  );
  await migrate('20261210100000_library_guestbook_unread.sql');
  await migrate('20261210110000_library_guestbook_recent_board.sql');
}, 30000);

afterAll(async () => {
  await db.close();
});

it('기존 쪽지는 공개로 유지하고 비공개 쪽지는 작성자와 주인만 목록에서 읽는다', async () => {
  await asUser(author, () =>
    db.query('SELECT public.leave_library_guestbook_note($1, $2, $3, $4)', [
      owner,
      privateNote,
      '둘만 볼 수 있는 쪽지',
      false,
    ])
  );
  const publicRow = { id: publicNote, is_public: true, window_slot: 1 };
  const privateRow = { id: privateNote, is_public: false, window_slot: null };
  expect(await readNotes(owner)).toEqual([publicRow, privateRow]);
  expect(await readNotes(author)).toEqual([publicRow, privateRow]);
  expect(await readNotes(visitor)).toEqual([publicRow]);
  await expect(
    asUser(owner, () =>
      db.query('SELECT public.set_library_guestbook_window_note($1, true)', [
        privateNote,
      ])
    )
  ).rejects.toThrow('GUESTBOOK_PRIVATE_NOTE');
  expect(await readNotes(owner)).toEqual([publicRow, privateRow]);
});

const unreadNotes = async (id: string) => {
  const { rows } = await asUser(id, () =>
    db.query<{ ids: string[] }>(
      'SELECT public.get_unread_library_guestbook_entries() AS ids'
    )
  );
  return rows[0].ids;
};

it('주인만 확인한 쪽지를 지우고, 확인 중 도착한 쪽지는 새 방명록에 남는다', async () => {
  const leaveNote = (entryId: string, isPublic: boolean) =>
    asUser(author, () =>
      db.query('SELECT public.leave_library_guestbook_note($1, $2, $3, $4)', [
        visitor,
        entryId,
        '안녕하세요. 서재 잘 보고 갑니다!',
        isPublic,
      ])
    );
  const acknowledge = (userId: string, ids: string[]) =>
    asUser(userId, () =>
      db.query('SELECT public.acknowledge_library_guestbook_entries($1)', [ids])
    );

  expect(await unreadNotes(owner)).not.toContain(publicNote);
  await leaveNote(firstUnreadNote, false);
  const opened = await unreadNotes(visitor);
  expect(opened).toEqual([firstUnreadNote]);
  expect(await unreadNotes(author)).toEqual([]);
  await acknowledge(author, opened);
  expect(await unreadNotes(visitor)).toEqual(opened);

  await leaveNote(nextUnreadNote, true);
  await acknowledge(visitor, opened);
  await acknowledge(visitor, opened);
  await leaveNote(firstUnreadNote, false);
  expect(await unreadNotes(visitor)).toEqual([nextUnreadNote]);
  expect((await readNotes(visitor, visitor)).map((note) => note.id)).toContain(
    firstUnreadNote
  );
  await acknowledge(visitor, [nextUnreadNote]);
  expect(await unreadNotes(visitor)).toEqual([]);
});

it('최근 공개 쪽지 여섯 장을 유지하고 직접 뗀 쪽지는 다시 붙일 때만 보여 준다', async () => {
  const ids = Array.from(
    { length: 7 },
    (_, index) => `00000000-0000-0000-0000-00000000002${index}`
  );
  const leave = (id: string) =>
    asUser(visitor, () =>
      db.query('SELECT public.leave_library_guestbook_note($1, $2, $3, true)', [
        author,
        id,
        '새 공개 쪽지',
      ])
    );
  const setAttached = (id: string, attached: boolean) =>
    asUser(author, () =>
      db.query('SELECT public.set_library_guestbook_window_note($1, $2)', [
        id,
        attached,
      ])
    );
  const placedIds = async () =>
    (await readNotes(visitor, author))
      .filter((note) => note.window_slot !== null)
      .map((note) => note.id);

  for (const id of ids) await leave(id);
  expect(await placedIds()).toEqual(ids.slice(1));
  expect(await readNotes(visitor, author)).toHaveLength(8);

  await setAttached(ids[6], false);
  await leave(ids[6]);
  expect(await placedIds()).toEqual(ids.slice(0, 6));

  await setAttached(legacyUnpinnedNote, true);
  expect(await placedIds()).toEqual([legacyUnpinnedNote, ...ids.slice(1, 6)]);
  await setAttached(ids[6], true);
  expect(await placedIds()).toEqual([legacyUnpinnedNote, ...ids.slice(2)]);
});

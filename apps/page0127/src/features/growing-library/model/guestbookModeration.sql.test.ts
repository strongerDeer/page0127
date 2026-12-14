import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, expect, it } from 'vitest';

import { GUESTBOOK_LIMIT_PER_DAY, GUESTBOOK_LIMIT_PER_ROOM } from './guestbook';

const db = new PGlite();
const id = (number: number) => `00000000-0000-0000-0000-${String(number).padStart(12, '0')}`;
const author = id(1);
const owner = id(2);
const visitor = id(3);
const moderator = id(4);
const demo = id(5);

const migrate = (name: string) =>
  db.exec(
    readFileSync(
      new URL(`../../../../../../supabase/migrations/${name}`, import.meta.url),
      'utf8'
    )
  );

const withRole = async <T>(
  role: 'authenticated' | 'service_role',
  user: string | null,
  query: () => Promise<T>
) => {
  await db.exec(`SET ROLE ${role}`);
  try {
    await db.query("SELECT set_config('request.jwt.claim.sub', $1, false)", [user ?? '']);
    return await query();
  } finally {
    await db.exec('RESET ROLE');
  }
};

beforeAll(async () => {
  await db.exec(`
    CREATE ROLE anon;
    CREATE ROLE authenticated;
    CREATE ROLE service_role BYPASSRLS;
    CREATE SCHEMA auth;
    GRANT USAGE ON SCHEMA auth TO authenticated;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS
      $$ SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    CREATE TABLE auth.users (id uuid PRIMARY KEY);
    CREATE TABLE public.profiles (
      id uuid PRIMARY KEY REFERENCES auth.users,
      onboarded_at timestamptz NOT NULL DEFAULT now(),
      is_demo boolean NOT NULL DEFAULT false
    );
    GRANT SELECT ON public.profiles TO authenticated;
    INSERT INTO auth.users SELECT ${Array.from({ length: 15 }, (_, index) => index + 1).map((index) => `'${id(index)}'::uuid`).join(' UNION ALL SELECT ')};
    INSERT INTO public.profiles (id) SELECT id FROM auth.users;
    UPDATE public.profiles SET is_demo = true WHERE id = '${demo}';

    CREATE TABLE public.books (id uuid PRIMARY KEY, is_public boolean, user_id uuid);
    CREATE TABLE public.book_comments (
      id uuid PRIMARY KEY, book_id uuid, global_book_id uuid, created_at timestamptz, user_id uuid
    );
    GRANT SELECT ON public.books, public.book_comments TO authenticated;
    CREATE TABLE public.story_comments (id uuid PRIMARY KEY, user_id uuid);
    GRANT SELECT ON public.story_comments TO authenticated;
  `);

  await migrate('20260806000000_create_comment_reports.sql');
  await db.exec(`
    ALTER TABLE public.reports ADD COLUMN story_comment_id uuid REFERENCES public.story_comments;
    ALTER TABLE public.reports DROP CONSTRAINT reports_one_target;
    ALTER TABLE public.reports ADD CONSTRAINT reports_one_target
      CHECK (num_nonnulls(comment_id, story_comment_id) = 1);
  `);
  await migrate('20261209000000_library_guestbook.sql');
  await migrate('20261210000000_library_guestbook_visibility.sql');
  await migrate('20261210100000_library_guestbook_unread.sql');
  await migrate('20261210110000_library_guestbook_recent_board.sql');
  await migrate('20261214000000_library_guestbook_moderation.sql');
}, 30000);

afterAll(() => db.close());

const leave = (
  by: string, roomId: string, noteId: string, isPublic = true, body = '안녕하세요'
) => withRole('service_role', null, () =>
  db.query('SELECT public.submit_library_guestbook_note($1,$2,$3,$4,$5)', [by, roomId, noteId, body, isPublic])
);

const report = (by: string, noteId: string, reason = 'spam', detail: string | null = null) =>
  withRole('service_role', null, async () => {
    const { rows } = await db.query<{ recorded: boolean }>(
      'SELECT public.report_library_guestbook_note($1,$2,$3,$4) AS recorded',
      [by, noteId, reason, detail]
    );
    return rows[0].recorded;
  });

const canRead = async (by: string, noteId: string) => {
  const { rows } = await withRole('service_role', null, () =>
    db.query(
      'SELECT id FROM public.library_guestbook_entries WHERE id = $1 AND NOT is_hidden AND (is_public OR author_id = $2 OR room_owner_id = $2)',
      [noteId, by]
    )
  );
  return rows.length > 0;
};

it('공개·비공개를 합쳐 같은 방 2건, 전체 5건을 제한하고 재시도는 새 글로 세지 않는다', async () => {
  for (let index = 0; index < GUESTBOOK_LIMIT_PER_ROOM; index++) {
    await leave(author, owner, id(30 + index), index === 0);
  }
  await expect(leave(author, owner, id(32))).rejects.toThrow('GUESTBOOK_ROOM_LIMIT');
  await leave(author, owner, id(30));
  await expect(leave(author, owner, id(30), true, '다른 본문')).rejects.toThrow('GUESTBOOK_ENTRY_CONFLICT');
  for (let index = GUESTBOOK_LIMIT_PER_ROOM; index < GUESTBOOK_LIMIT_PER_DAY; index++) {
    await leave(author, id(6 + index), id(41 + index));
  }
  await expect(leave(author, id(10), id(50))).rejects.toThrow('GUESTBOOK_AUTHOR_LIMIT');
  await db.query("UPDATE public.library_guestbook_entries SET created_at = now() - interval '25 hours' WHERE id = $1", [id(30)]);
  await leave(author, owner, id(51));
});

it('일반 사용자는 방명록을 직접 읽거나 쓰지 못하고 체험 계정도 작성·신고할 수 없다', async () => {
  const direct = (query: string, args: unknown[]) =>
    withRole('authenticated', author, () => db.query(query, args));
  await expect(direct('SELECT id FROM public.library_guestbook_entries', [])).rejects.toThrow('permission denied');
  await expect(direct('SELECT public.set_library_guestbook_window_note($1,true)', [id(30)])).rejects.toThrow('permission denied');
  await expect(direct('SELECT public.leave_library_guestbook_note($1,$2,$3)', [owner, id(61), '도움말'])).rejects.toThrow('permission denied');
  await expect(direct('SELECT public.leave_library_guestbook_note($1,$2,$3,true)', [owner, id(61), '도움말'])).rejects.toThrow('permission denied');
  await expect(direct('SELECT public.submit_library_guestbook_note($1,$2,$3,$4,true)', [author, owner, id(61), '도움말'])).rejects.toThrow('permission denied');
  await expect(direct('SELECT public.report_library_guestbook_note($1,$2,$3,$4)', [visitor, id(30), 'spam', null])).rejects.toThrow('permission denied');
  await expect(direct('SELECT public.moderate_library_guestbook_report($1,$2,$3)', [id(61), moderator, 'hide'])).rejects.toThrow('permission denied');
  await expect(direct("INSERT INTO public.reports (reporter_id, guestbook_entry_id, reason) VALUES ($1,$2,'spam')", [author, id(30)])).rejects.toThrow('row-level security');
  await expect(leave(demo, owner, id(62))).rejects.toThrow('GUESTBOOK_FORBIDDEN');
  await expect(report(demo, id(30))).rejects.toThrow('GUESTBOOK_REPORT_FORBIDDEN');
});

it('본인 쪽지와 볼 수 없는 비공개 쪽지를 거절하고 신고를 중복 저장하지 않는다', async () => {
  await expect(report(author, id(30))).rejects.toThrow('GUESTBOOK_REPORT_FORBIDDEN');
  await expect(report(visitor, id(31))).rejects.toThrow('GUESTBOOK_REPORT_FORBIDDEN');
  expect(await canRead(visitor, id(31))).toBe(false);
  expect(await canRead(owner, id(31))).toBe(true);
  await expect(report(owner, id(31), 'other')).rejects.toThrow('GUESTBOOK_REPORT_INVALID');
  expect(await report(owner, id(31), 'other', '운영자 확인을 요청합니다')).toBe(true);
  expect(await report(owner, id(31), 'spam')).toBe(false);
  expect(await report(visitor, id(30))).toBe(true);
  expect(await report(owner, id(30))).toBe(true);
});

it('신고만으로 숨기지 않고 운영자가 처리하면 목록과 보드에서 숨긴 뒤 복구할 수 있다', async () => {
  const noteId = id(30);
  expect(await canRead(visitor, noteId)).toBe(true);
  const { rows: [row] } = await db.query<{ id: string }>(
    'SELECT id FROM public.reports WHERE guestbook_entry_id = $1 AND reporter_id = $2',
    [noteId, visitor]
  );
  const moderate = (action: string) => withRole('service_role', null, () =>
    db.query('SELECT public.moderate_library_guestbook_report($1,$2,$3)', [row.id, moderator, action])
  );

  await moderate('hide');
  expect(await canRead(visitor, noteId)).toBe(false);
  expect(await canRead(owner, noteId)).toBe(false);
  expect(await canRead(author, noteId)).toBe(false);
  expect(await report(visitor, noteId)).toBe(false);
  await expect(report(id(12), noteId)).rejects.toThrow('GUESTBOOK_REPORT_FORBIDDEN');
  const { rows } = await db.query(
    'SELECT is_hidden, window_slot FROM public.library_guestbook_entries WHERE id = $1',
    [noteId]
  );
  expect(rows).toEqual([{ is_hidden: true, window_slot: null }]);
  const { rows: reports } = await db.query(
    "SELECT status FROM public.reports WHERE guestbook_entry_id = $1 AND status <> 'resolved'",
    [noteId]
  );
  expect(reports).toHaveLength(0);

  await moderate('restore');
  expect(await canRead(visitor, noteId)).toBe(true);
  const { rows: restored } = await db.query<{ window_slot: number }>(
    'SELECT window_slot FROM public.library_guestbook_entries WHERE id = $1',
    [noteId]
  );
  expect(restored[0].window_slot).toBeGreaterThan(0);
});

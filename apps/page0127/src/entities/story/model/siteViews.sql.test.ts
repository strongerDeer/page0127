import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

it('공개 글만 집계하고 글 삭제·비공개, 중복·기간 경계·권한을 지킨다', async () => {
  const db = new PGlite();
  const id = '11111111-1111-4111-8111-111111111111';
  const hidden = '22222222-2222-4222-8222-222222222222';
  try {
    await db.exec(`create role anon;create role authenticated;create role service_role bypassrls;
 create table public.stories(id uuid primary key,is_published boolean);
 grant select,update on public.stories to service_role;
 alter default privileges in schema public grant all on tables to anon, authenticated;
 insert into public.stories values ('${id}',true),('${hidden}',false);`);
    await db.exec(
      readFileSync(
        new URL(
          '../../../../../../supabase/migrations/20261221003000_story_site_views.sql',
          import.meta.url
        ),
        'utf8'
      )
    );
    const record = (key: string, story = id) =>
      db.query('select public.record_story_view($1,$2)', [story, key]);
    const read = async (offset = 0) =>
      (
        await db.query<{
          r: { started: string | null; counts: Record<string, number> };
        }>(
          "select public.read_story_views((now() at time zone 'Asia/Seoul')::date+$1::int,(now() at time zone 'Asia/Seoul')::date+$1::int) r",
          [offset]
        )
      ).rows[0].r;
    for (const role of ['anon', 'authenticated']) {
      await db.exec(`set role ${role}`);
      await expect(record(id)).rejects.toThrow(/permission denied/);
      await expect(read()).rejects.toThrow(/permission denied/);
      const { rows } =
        await db.query(`select table_name from information_schema.role_table_grants
        where table_schema = 'public' and grantee = current_user
        and table_name in ('story_view_start','story_daily_views','story_view_receipts')`);
      expect(rows).toEqual([]);
      await db.exec('reset role');
    }
    await db.exec('set role service_role');
    await record(hidden, hidden);
    expect(await read()).toEqual({ started: null, counts: {} });
    await Promise.all([record(id), record(id), record(hidden)]);
    expect((await read()).counts).toEqual({ [id]: 2 });
    expect((await read(-1)).counts).toEqual({});
    expect((await read(1)).counts).toEqual({});
    await db.exec('update public.stories set is_published=false');
    await record(crypto.randomUUID());
    expect((await read()).counts).toEqual({ [id]: 2 });
    await db.exec('reset role; delete from public.stories');
    expect((await read()).counts).toEqual({});
  } finally {
    await db.close();
  }
}, 20000);

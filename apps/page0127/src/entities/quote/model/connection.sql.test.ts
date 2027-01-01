import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

it('문장 연결은 소유자만 보고 수정하면 폐기한다. 예산과 월 한도는 캐시 삭제 뒤에도 남는다', async () => {
  const db = new PGlite();
  const me = '10000000-0000-0000-0000-000000000001';
  const a = '20000000-0000-0000-0000-000000000001';
  const b = '20000000-0000-0000-0000-000000000002';
  try {
    await db.exec(`
 create role anon;create role authenticated;create role service_role;
 create function public.block_demo_writes() returns trigger language plpgsql as $$
 begin
   if current_setting('test.demo',true) = 'true' then raise exception 'demo_read_only'; end if;
   return null;
 end; $$;
 create schema auth;
 create table auth.users(id uuid primary key);
 insert into auth.users values ('${me}');
 create function auth.uid() returns uuid language sql stable as $$select current_setting('test.uid')::uuid$$;
 grant usage on schema auth to authenticated;
 create table book_quotes(id uuid primary key,user_id uuid,isbn text,text text);
 insert into book_quotes values ('${a}','${me}','a','a'),('${b}','${me}','b','b');
 create table ai_usage_logs(id uuid primary key default gen_random_uuid(),user_id uuid,feature text check(feature in ('taste_analysis')),created_at timestamptz default now());
 create table taste_analyses(cost_in_cents int,created_at timestamptz default now());
 create table compatibility_analyses(like taste_analyses including defaults);
 create table reading_autobiographies(like taste_analyses including defaults);
 `);
    await db.exec(
      readFileSync(
        new URL(
          '../../../../../../supabase/migrations/20270101180000_quote_connections.sql',
          import.meta.url
        ),
        'utf8'
      )
    );
    await db.exec("set test.demo='true'");
    for (const table of ['quote_vectors', 'quote_connections']) {
      await expect(db.exec(`delete from ${table}`)).rejects.toThrow(
        'demo_read_only'
      );
    }
    await db.exec("set test.demo='false'");
    await db.exec(`insert into quote_vectors values ('${a}','${me}','v',array_fill(0::real,array[256]));
 insert into quote_connections values ('${me}','v','${a}','${b}','설명');
 set role authenticated;set test.uid='${me}';`);
    const rows = async () =>
      (await db.query('select * from quote_connections')).rows.length;
    expect(await rows()).toBe(1);
    await expect(db.query('select * from quote_vectors')).rejects.toThrow();
    await db.exec(`set test.uid='${b}'`);
    expect(await rows()).toBe(0);
    await db.exec(`set test.uid='${me}'`);
    const reserve = async () =>
      (
        await db.query<{ allowed: boolean }>(
          "select allowed from reserve_ai_usage('quote_link',10)"
        )
      ).rows[0].allowed;
    for (let n = 0; n < 3; n++) expect(await reserve()).toBe(true);
    expect(await reserve()).toBe(false);
    await db.exec(`reset role;update book_quotes set text='새 문장' where id='${a}';
 update ai_usage_logs set quote_cost_cents=0.4;
 insert into taste_analyses(cost_in_cents) values(9);`);
    expect(await rows()).toBe(0);
    expect((await db.query('select * from quote_vectors')).rows).toHaveLength(
      0
    );
    expect(
      (
        await db.query<{ allowed: boolean }>(
          "select allowed from reserve_ai_usage('compatibility',10)"
        )
      ).rows[0].allowed
    ).toBe(false);
  } finally {
    await db.close();
  }
}, 15000);

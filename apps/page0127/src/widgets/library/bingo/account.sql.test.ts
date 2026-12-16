import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, expect, it } from 'vitest';

const db = new PGlite();
const migration = (name: string) =>
  readFileSync('../../supabase/migrations/' + name + '.sql', 'utf8');
const me = '11111111-1111-4111-8111-111111111111';
const other = '22222222-2222-4222-8222-222222222222';
const year = Math.max(
  2027,
  new Date(Date.now() + 9 * 3600000).getUTCFullYear()
);
const insert = (id: string, edition = year) =>
  db.query(
    "insert into public.reading_bingo_games values ($1,$2,1,'{}') returning revision",
    [id, edition]
  );

beforeAll(async () => {
  const demo = migration('20261121000100_demo_account');
  await db.exec(`
 create role anon; create role service_role;
 create role authenticated;
 create schema auth;
 create table auth.users(id uuid primary key);
 insert into auth.users values ('${me}'),('${other}');
 create function auth.uid() returns uuid language sql as $$select current_setting('test.reader_id')::uuid$$;
 grant usage on schema auth to authenticated;
 ${demo.slice(demo.indexOf('create or replace function public.is_demo_request()'), demo.indexOf('-- 사용자 기록이 남는 테이블만'))}
 ${migration('20261216050000_reading_bingo')}
 insert into public.reading_bingo_games values ('${other}',2027,1,'{"original":true}');
 ${migration('20261216060000_reading_bingo_years')}
 `);
}, 20000);
afterAll(async () => {
  await db.close();
});
it('본인만 저장하고 다른 기기의 이전 버전으로 덮어쓰지 못한다', async () => {
  expect(
    (await db.query('select game from public.reading_bingo_games')).rows
  ).toEqual([{ game: { original: true } }]);
  await db.exec(
    `delete from public.reading_bingo_games where user_id='${other}';set role authenticated;set test.reader_id='${me}';`
  );
  await expect(insert(me, year + 1)).rejects.toThrow();
  if (year > 2027) await expect(insert(me, year - 1)).rejects.toThrow();
  expect((await insert(me)).rows).toEqual([{ revision: 1 }]);
  const save = () =>
    db.query(
      "update public.reading_bingo_games set revision=2,game='{}' where revision=1 returning revision"
    );
  expect((await save()).rows).toEqual([{ revision: 2 }]);
  expect((await save()).rows).toEqual([]);
  await expect(insert(other)).rejects.toThrow();
  await db.exec(`set test.reader_id='${other}';`);
  expect(
    (await db.query('select * from public.reading_bingo_games')).rows
  ).toEqual([]);
  expect(
    (
      await db.query(
        'update public.reading_bingo_games set revision=3 returning revision'
      )
    ).rows
  ).toEqual([]);
  await db.exec(`set request.jwt.claims='{"app_metadata":{"demo":true}}';`);
  await expect(insert(other)).rejects.toThrow('demo_read_only');
  await db.exec('set role anon');
  await expect(
    db.query('select * from public.reading_bingo_games')
  ).rejects.toThrow();
  await db.exec(
    `reset role;reset request.jwt.claims;delete from auth.users where id='${me}'`
  );
  expect(
    (await db.query('select * from public.reading_bingo_games')).rows
  ).toEqual([]);
});

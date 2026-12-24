import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { beforeAll, expect, it } from 'vitest';

import { manualTile } from './board';

// 2026-12-24: 12/21(#942) 전에는 표지를 눌러 직접 동그라미를 칠 수 있었다.
// 그때 생긴 줄은 판에서 지워졌지만, 트리거가 배지 날짜를 계속 지켜서 남았다.
const db = new PGlite();
const migration = (name: string) =>
  readFileSync('../../supabase/migrations/' + name + '.sql', 'utf8');
const ghost = '11111111-1111-4111-8111-111111111111';
const real = '22222222-2222-4222-8222-222222222222';
const board = (read: number[]) =>
  Array.from({ length: 9 }, (_, i) => ({
    ...manualTile('책 ' + i),
    read: read.includes(i),
  }));
const dates = async (id: string) =>
  (
    await db.query<{ first: string | null; sizes: Record<string, string> }>(
      'select first_bingo_on::text as first, bingo_completed_on as sizes from public.reading_bingo_games where user_id=$1',
      [id]
    )
  ).rows[0];

beforeAll(async () => {
  const demo = migration('20261121000100_demo_account');
  await db.exec(`
 create role anon; create role service_role;
 create role authenticated;
 create schema auth;
 create table auth.users(id uuid primary key);
 insert into auth.users values ('${ghost}'),('${real}');
 create function auth.uid() returns uuid language sql as $$select nullif(current_setting('test.reader_id',true),'')::uuid$$;
 create table public.profiles(id uuid);
 create table public.user_daily_visits(user_id uuid,visit_date date);
 create table public.taste_analyses(user_id uuid,created_at timestamptz);
 create table public.compatibility_analyses(user_id_1 uuid,user_id_2 uuid,created_at timestamptz);
 grant usage on schema auth to authenticated;
 ${demo.slice(demo.indexOf('create or replace function public.is_demo_request()'), demo.indexOf('-- 사용자 기록이 남는 테이블만'))}
 ${migration('20261216050000_reading_bingo')}
 ${migration('20261216060000_reading_bingo_years')}
 ${migration('20261216070000_reading_bingo_badge')}
 ${migration('20261216080000_reading_bingo_levels')}
 ${migration('20261217061000_reading_bingo_size_goals')}
 `);
  // 둘 다 한 줄(3×3 첫 가로줄)을 저장해 첫 빙고·3×3 날짜를 받는다.
  for (const id of [ghost, real])
    await db.query(
      'insert into public.reading_bingo_games(user_id,edition,revision,game) values ($1,2027,1,$2)',
      [id, { size: 3, boards: { 3: board([0, 1, 2, 3, 4, 5, 6, 7, 8]) } }]
    );
  // ghost 는 나중에 동그라미가 전부 지워진 판으로 저장된다.
  await db.query(
    'update public.reading_bingo_games set game=$2, revision=2 where user_id=$1',
    [ghost, { size: 3, boards: { 3: board([]) } }]
  );
}, 20000);

it('정리 전: 판에 줄이 없어도 트리거가 예전 배지 날짜를 지킨다', async () => {
  expect((await dates(ghost)).first).not.toBeNull();
  expect((await dates(ghost)).sizes).toHaveProperty('3');
});

it('정리 후: 줄이 없는 판의 배지만 비우고 진짜 줄이 있는 판과 게임은 그대로 둔다', async () => {
  const before = await db.query(
    'select user_id,game,revision from public.reading_bingo_games order by user_id'
  );
  await db.exec(migration('20261224050000_reading_bingo_clear_ghost_badges'));
  expect(await dates(ghost)).toEqual({ first: null, sizes: {} });
  const kept = await dates(real);
  expect(kept.first).not.toBeNull();
  expect(kept.sizes).toHaveProperty('3');
  const after = await db.query(
    'select user_id,game,revision from public.reading_bingo_games order by user_id'
  );
  expect(after.rows).toEqual(before.rows);
  // 트리거가 다시 켜져서 이후 진짜 한 줄은 다시 배지를 준다.
  await db.query(
    'update public.reading_bingo_games set game=$2, revision=3 where user_id=$1',
    [ghost, { size: 3, boards: { 3: board([0, 4, 8]) } }]
  );
  expect((await dates(ghost)).first).not.toBeNull();
});

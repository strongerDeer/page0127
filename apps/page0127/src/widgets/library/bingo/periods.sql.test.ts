import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, expect, it } from 'vitest';

import { manualTile } from './board';

// 2026-12-24 HJ: 빙고는 판 단위. DB도 연도 대신 판의 시작일로 완독을 검사하고,
// 목표를 달성한 판은 '완료한 빙고' 기록으로 남긴다.
const db = new PGlite();
const migration = (name: string) =>
  readFileSync('../../supabase/migrations/' + name + '.sql', 'utf8');
const me = '11111111-1111-4111-8111-111111111111';
const other = '22222222-2222-4222-8222-222222222222';
const board = (titles: string[], read: number[]) =>
  Array.from({ length: 9 }, (_, i) => ({
    ...manualTile(titles[i] ?? '빈 ' + i),
    read: read.includes(i),
  }));
const titles = Array.from({ length: 9 }, (_, i) => '책' + i);
const save = (game: object) =>
  db.query(
    'update public.reading_bingo_games set game=$1, revision=revision+1 where user_id=$2',
    [game, me]
  );
const history = async () =>
  (
    await db.query<{
      board_key: string;
      size: number;
      started_on: string;
      finished_on: string;
    }>(
      'select board_key,size,started_on::text,finished_on::text from public.reading_bingo_history order by id'
    )
  ).rows;

beforeAll(async () => {
  const demo = migration('20261121000100_demo_account');
  await db.exec(`
 create role anon; create role service_role;
 create role authenticated;
 create schema auth;
 create table auth.users(id uuid primary key);
 insert into auth.users values ('${me}'),('${other}');
 create function auth.uid() returns uuid language sql as $$select nullif(current_setting('test.reader_id',true),'')::uuid$$;
 create table public.profiles(id uuid);
 create table public.user_daily_visits(user_id uuid,visit_date date);
 create table public.taste_analyses(user_id uuid,created_at timestamptz);
 create table public.compatibility_analyses(user_id_1 uuid,user_id_2 uuid,created_at timestamptz);
 create table public.books(id uuid primary key default gen_random_uuid(), user_id uuid, isbn text,title text,status text,completed_date date,completed_year int, created_at timestamptz default now());
 grant select on public.books to authenticated;
 grant usage on schema auth to authenticated;
 ${demo.slice(demo.indexOf('create or replace function public.is_demo_request()'), demo.indexOf('-- 사용자 기록이 남는 테이블만'))}
 ${migration('20261216050000_reading_bingo')}
 ${migration('20261216060000_reading_bingo_years')}
 ${migration('20261216070000_reading_bingo_badge')}
 ${migration('20261216080000_reading_bingo_levels')}
 ${migration('20261216134500_reading_bingo_december')}
 ${migration('20261217061000_reading_bingo_size_goals')}
 ${migration('20261221053500_reading_bingo_records')}
 ${migration('20261224050000_reading_bingo_clear_ghost_badges')}
 ${migration('20261224060000_reading_bingo_periods')}
 ${migration('20270101220000_single_active_reading_bingo')}
 insert into public.books(user_id,title,status,completed_date) values
  ('${me}','책0','completed','2026-12-23'),
  ('${me}','책1','completed','2026-12-24'),
  ('${me}','책2','completed','2026-12-31'),
  ('${me}','책3','completed','2027-01-01'),
  ('${me}','책4','completed','2028-05-05'),
  ('${me}','책8','completed','2027-03-01'),
  ('${me}','책9','completed','2027-03-02'),
  ('${other}','책5','completed','2027-01-01');
 insert into public.books(user_id,title,status,completed_year,created_at) values
  ('${me}','책6','completed',2027,'2027-02-01T00:00:00Z'),
  ('${me}','책7','completed',2019,'2027-02-01T00:00:00Z');
 insert into public.reading_bingo_games(user_id,edition,revision,game) values ('${me}',2027,1,'{"size":3,"boards":{}}');
 `);
}, 20000);
afterAll(() => db.close());

it('판 시작일 이후 완독만 칸으로 인정하고, 연도는 보지 않는다', async () => {
  const missions = { 3: { startedOn: '2026-12-24' } };
  const ok = (read: number[]) =>
    save({ size: 3, boards: { 3: board(titles, read) }, missions });
  // 책1(시작일)·책2(12/31)·책3(새해)·책4(2028)·책6(연도만, 그 해 등록) 모두 인정
  await ok([1, 2, 3, 4, 6]);
  await db.exec('begin');
  for (const bad of [0, 5, 7]) {
    await db.exec('savepoint bad');
    // 책0 시작 전 · 책5 다른 회원 · 책7 오래전 연도만
    await expect(ok([bad])).rejects.toMatchObject({ code: '23514' });
    await db.exec('rollback to bad');
  }
  await db.exec('rollback');
});

it('다음 단계 판은 첫 판 시작일(countsFrom)부터 센다', async () => {
  const missions = {
    3: { startedOn: '2027-01-10', countsFrom: '2026-12-24' },
  };
  await save({ size: 3, boards: { 3: board(titles, [1, 2]) }, missions });
  await db.exec('begin');
  await expect(
    save({
      size: 3,
      boards: { 3: board(titles, [1]) },
      missions: { 3: { startedOn: '2027-01-10' } },
    })
  ).rejects.toMatchObject({ code: '23514' });
  await db.exec('rollback');
});

it('목표를 달성한 판만 완료 기록에 남기고, 같은 판은 한 번만 쌓는다', async () => {
  const startedOn = '2026-12-24';
  // 첫 가로줄 + 첫 세로줄 + 대각선 = 3빙고(7칸, 서로 다른 완독 7권)
  const cells = [
    '책1',
    '책2',
    '책3',
    '책4',
    '책8',
    '미완',
    '책6',
    '미완2',
    '책9',
  ];
  const goal = board(cells, [0, 1, 2, 3, 4, 6, 8]);
  // 두 줄만(목표 미달) → 기록 없음
  await save({
    size: 3,
    boards: { 3: board(cells, [0, 1, 2, 3, 6]) },
    missions: { 3: { startedOn } },
  });
  expect(await history()).toEqual([]);
  const done = {
    size: 3,
    boards: { 3: goal },
    missions: { 3: { startedOn, finishedOn: '2027-03-02' } },
  };
  await save(done);
  await save({
    ...done,
    challenge: board(titles, []),
    auto: { seen: [], queues: { 3: [], challenge: [] } },
  });
  await save(done); // 같은 판을 다시 저장해도 한 번만
  expect(await history()).toEqual([
    {
      board_key: '3',
      size: 3,
      started_on: startedOn,
      finished_on: '2027-03-02',
    },
  ]);
  // 새로 시작한 판(다른 시작일)은 따로 쌓인다. 시작 안 한 판은 기록 안 함.
  await save({
    size: 3,
    boards: { 3: goal },
    missions: { 3: { startedOn: '2026-12-20' } },
  });
  expect(await history()).toHaveLength(2);
  expect((await history())[1].finished_on).toMatch(/^\d{4}-\d{2}-\d{2}$/);
});

it('완료 기록은 본인만 읽고, 회원이 직접 쓰거나 지울 수 없다', async () => {
  await db.exec('begin');
  try {
    await db.exec(`set role authenticated; set test.reader_id='${other}';`);
    expect(
      (await db.query('select * from public.reading_bingo_history')).rows
    ).toEqual([]);
    await db.exec(`set test.reader_id='${me}';`);
    expect(
      (await db.query('select * from public.reading_bingo_history')).rows
    ).toHaveLength(2);
    for (const sql of [
      `insert into public.reading_bingo_history(user_id,board_key,size,started_on,finished_on,board) values ('${me}','3',3,'2027-01-01','2027-01-02','[]')`,
      'delete from public.reading_bingo_history',
      "update public.reading_bingo_history set finished_on='2020-01-01'",
    ]) {
      await db.exec('savepoint w');
      await expect(db.exec(sql)).rejects.toThrow(/permission denied/);
      await db.exec('rollback to w');
    }
  } finally {
    await db.exec('rollback');
  }
});

it('연도와 상관없이 고정된 한 칸(2027)에만 저장한다', async () => {
  await db.exec('begin');
  try {
    await db.exec(`set role authenticated; set test.reader_id='${me}';`);
    await db.query(
      'update public.reading_bingo_games set revision=revision+1 where user_id=$1',
      [me]
    );
    await db.exec('savepoint y');
    await expect(
      db.query(
        "insert into public.reading_bingo_games(user_id,edition,revision,game) values ($1,2028,1,'{}')",
        [me]
      )
    ).rejects.toThrow(/row-level security/);
    await db.exec('rollback to y');
  } finally {
    await db.exec('rollback');
  }
});

it('현재 DB가 전체 도서에서 고른 판본을 ISBN으로만 완독 확인한다', async () => {
  await db.exec('begin');
  try {
    const isbn = '9788932474272';
    const game = {
      size: 3,
      boards: { 3: board(titles, []) },
      challenge: board(['판본 제목'], [0]),
      missions: { challenge: { startedOn: '2026-12-25' } },
    };
    game.challenge[0] = {
      ...game.challenge[0],
      id: 'catalog:' + isbn,
      isbn,
    };
    await db.query(
      'insert into public.books(user_id,isbn,title,status,completed_date) values ($1,$2,$3,$4,$5)',
      [me, '9788932474258', '판본 제목', 'completed', '2026-12-30']
    );
    await db.exec('savepoint other_edition');
    await expect(save(game)).rejects.toMatchObject({ code: '23514' });
    await db.exec('rollback to other_edition');
    await db.query(
      'insert into public.books(user_id,isbn,title,status,completed_date) values ($1,$2,$3,$4,$5)',
      [me, isbn, '표기 수정된 판본 제목', 'completed', '2026-12-30']
    );
    await save(game);
  } finally {
    await db.exec('rollback');
  }
});

it('자유판 크기나 모드가 달라도 진행 중인 두 판은 함께 저장할 수 없다', async () => {
  const draft = board(titles, []);
  for (const key of ['4', 'challenge']) {
    await expect(
      save({
        size: 3,
        boards: { 3: draft, 4: Array(16).fill(null) },
        challenge: draft,
        missions: { 3: { startedOn: '2027-01-01', finishedOn: '2027-01-01' } },
        auto: { seen: [], queues: { 3: [], [key]: [] } },
      })
    ).rejects.toMatchObject({
      code: '23514',
      constraint: 'reading_bingo_at_most_one_active',
    });
  }
});

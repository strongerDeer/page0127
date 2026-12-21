import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, expect, it } from 'vitest';

import { manualTile, score } from './board';

const db = new PGlite();
const threeLines = (n: number) =>
  Array.from({ length: n * n }, (_, i) => ({
    ...manualTile('비공개 ' + i),
    read: i < n || i % n === 1 || i % (n + 1) === 0,
  }));
const rowsAndColumn = (n: number, reached: boolean) =>
  Array.from({ length: n * n }, (_, i) => ({
    ...manualTile('비공개 ' + i),
    read: i < n * (n - 1) || (reached && i % n === 1),
  }));
const migration = (name: string) =>
  readFileSync('../../supabase/migrations/' + name + '.sql', 'utf8');
const me = '11111111-1111-4111-8111-111111111111';
const other = '22222222-2222-4222-8222-222222222222';
const prior = '33333333-3333-4333-8333-333333333333';
const existing = {
  boards: {
    7: rowsAndColumn(7, true),
    6: threeLines(6),
    5: threeLines(5).map((t) => ({ ...t, read: true })),
  },
  challenge: Array(16).fill(null),
};
const year = Math.max(
  2027,
  new Date(Date.now() + 9 * 3600000).getUTCFullYear()
);
const insert = (id: string, edition = year) =>
  db.query(
    "insert into public.reading_bingo_games(user_id,edition,revision,game) values ($1,$2,1,'{}') returning revision",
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
 create function auth.uid() returns uuid language sql as $$select nullif(current_setting('test.reader_id',true),'')::uuid$$;
 create table public.profiles(id uuid);
 insert into public.profiles values ('${me}'),('${other}');
 create table public.user_daily_visits(user_id uuid,visit_date date);
 create table public.taste_analyses(user_id uuid,created_at timestamptz);
 create table public.compatibility_analyses(user_id_1 uuid,user_id_2 uuid,created_at timestamptz);
 grant usage on schema auth to authenticated;
 ${demo.slice(demo.indexOf('create or replace function public.is_demo_request()'), demo.indexOf('-- 사용자 기록이 남는 테이블만'))}
 ${migration('20261216050000_reading_bingo')}
 insert into public.reading_bingo_games values ('${other}',2027,1,'{"original":true}');
 ${migration('20261216060000_reading_bingo_years')}
 ${migration('20261216070000_reading_bingo_badge')}
 ${migration('20261216080000_reading_bingo_levels')}
 `);
  await db.exec(`insert into auth.users values ('${prior}');`);
  await db.query(
    'insert into public.reading_bingo_games(user_id,edition,revision,game) values ($1,2027,8,$2)',
    [prior, existing]
  );
  await db.exec(migration('20261217061000_reading_bingo_size_goals'));
}, 20000);
it('크기별 목표를 달성한 기존 판과 통과한 도전 단계만 소급하고 자유판 건너뛰기·게임·저장 버전을 보존한다', async () => {
  const {
    rows: [row],
  } = await db.query<{
    game: unknown;
    revision: number;
    dates: Record<string, string>;
  }>(
    'select game,revision,bingo_completed_on as dates from public.reading_bingo_games where user_id=$1',
    [prior]
  );
  expect(row.game).toEqual(existing);
  expect(row.revision).toBe(8);
  expect(Object.keys(row.dates)).toEqual(['3', '5', '7']);
  await db.query('delete from auth.users where id=$1', [prior]);
});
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
  const board = Array(9).fill(null);
  const tile = { title: '비공개 책', read: true };
  const write = async () =>
    db.query(
      'update public.reading_bingo_games set game=$1 returning first_bingo_on::text as day',
      [{ challenge: board }]
    );
  board[2] = board[4] = tile;
  expect((await write()).rows).toEqual([{ day: null }]);
  board[6] = tile;
  const {
    rows: [{ day }],
  } = (await write()) as { rows: { day: string }[] };
  expect(day).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  board.fill(null);
  expect((await write()).rows).toEqual([{ day }]);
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
  const result = await db.query(
    'select public.get_public_badge_activity($1) as activity',
    [me]
  );
  expect(result.rows).toEqual([
    {
      activity: {
        firstBingoOn: day,
        bingoMilestones: [],
        firstCompatibilityAt: null,
        firstTasteAnalysisAt: null,
        visitCount: null,
        visitMilestones: [],
      },
    },
  ]);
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
it('DB에서도 12월에만 두 판 저장을 허용하고 새해에는 작년 판을 잠근다', async () => {
  const policy = migration('20261216134500_reading_bingo_december').replaceAll(
    'now()',
    "current_setting('test.bingo_now')::timestamptz"
  );
  await db.exec('begin; reset role;');
  try {
    await db.exec(`
      insert into auth.users values ('${me}') on conflict do nothing;
      insert into public.reading_bingo_games(user_id,edition,revision,game)
        values ('${me}',2027,7,'{"original":true}');
      ${policy}
      set role authenticated;
      set test.reader_id='${me}';
      set test.bingo_now='2027-11-30T14:59:59Z';
    `);
    expect(
      (await db.query('select revision, game from public.reading_bingo_games'))
        .rows
    ).toEqual([{ revision: 7, game: { original: true } }]);
    await db.exec('savepoint november');
    await expect(insert(me, 2028)).rejects.toThrow(/row-level security/);
    await db.exec(
      "rollback to november; set test.bingo_now='2027-11-30T15:00:00Z'"
    );
    await insert(me, 2028);
    await db.exec('update public.reading_bingo_games set revision=revision+1');
    await db.exec("set test.bingo_now='2027-12-31T15:00:00Z'");
    expect(
      (
        await db.query(
          'select edition from public.reading_bingo_games order by edition'
        )
      ).rows
    ).toEqual([{ edition: 2027 }, { edition: 2028 }]);
    await db.exec(
      'update public.reading_bingo_games set revision=3 where edition=2028'
    );
    await expect(
      db.exec(
        'update public.reading_bingo_games set revision=3 where edition=2027'
      )
    ).rejects.toThrow(/row-level security/);
  } finally {
    await db.exec('rollback');
  }
});
it('3~8열의 가로·세로·대각선과 미완성 판에서 DB 배지가 화면 판정과 일치한다', async () => {
  for (let n = 3; n <= 8; n++) {
    for (const at of [
      (i: number) => n + i,
      (i: number) => i * n + 1,
      (i: number) => i * (n + 1),
      (i: number) => (i + 1) * (n - 1),
    ]) {
      const grid = Array(n * n).fill(null);
      for (let i = 0; i < n; i++) grid[at(i)] = { read: true, title: '한 권' };
      const line = async () =>
        (
          await db.query<{ won: boolean }>(
            'select public.reading_bingo_has_line($1) as won',
            [{ boards: { [n]: grid } }]
          )
        ).rows[0].won;
      expect(await line()).toBe(true);
      grid[at(1)] = null;
      expect(await line()).toBe(false);
    }
  }
});

it('목표를 달성한 크기의 최초 날짜만 공개하고 판 확장·수정·연도 변경에도 보존한다', async () => {
  const full = (n: number) =>
    Array.from({ length: n * n }, (_, i) => ({
      title: 'private ' + i,
      read: true,
    }));
  const read = async () =>
    (
      await db.query<{ milestones: { size: number; at: string }[] }>(
        "select public.get_public_badge_activity($1)->'bingoMilestones' as milestones",
        [other]
      )
    ).rows[0].milestones;
  await db.exec(
    `reset role;reset request.jwt.claims;set test.reader_id='${other}';`
  );
  // Simulate a reader whose first full free board was 5×5.
  await db.query(
    'insert into public.reading_bingo_games(user_id,edition,revision,game,bingo_completed_on) values ($1,$2,1,$3,$4)',
    [other, year, { boards: { 5: full(5) } }, { 8: '1999-01-01' }]
  );
  const day = (await read())[0].at;
  expect(await read()).toEqual([{ size: 5, at: day }]);
  await db.exec('set role authenticated');
  const save = (game: unknown) =>
    db.query('update public.reading_bingo_games set game=$1 where edition=$2', [
      game,
      year,
    ]);
  await save({
    boards: { 4: threeLines(4).map((t, i) => ({ ...t, read: i < 8 })) },
    challenge: threeLines(3),
  });
  expect(await read()).toEqual([
    { size: 3, at: day },
    { size: 5, at: day },
  ]);
  for (let n = 4; n <= 8; n++)
    await save({ challenge: rowsAndColumn(n, true) });
  await save({ challenge: [] });
  const expected = [3, 4, 5, 6, 7, 8].map((size) => ({ size, at: day }));
  expect(await read()).toEqual(expected);
  await db.exec(
    "reset role;insert into public.reading_bingo_games(user_id,edition,revision,game) values ('" +
      other +
      "'," +
      (year + 1) +
      ",1,'{}');set role anon"
  );
  expect(await read()).toEqual(expected);
  await db.exec('reset role');
});

it('첫 한 줄과 크기별 목표는 별개이며 자유판과 도전판의 줄 수를 더하지 않는다', async () => {
  await db.exec('begin; reset role;');
  try {
    await db.query('insert into auth.users values ($1)', [prior]);
    await db.exec(`set role authenticated;set test.reader_id='${prior}';`);
    await insert(prior);
    const save = async (game: unknown) =>
      (
        await db.query<{ day: string; dates: Record<string, string> }>(
          'update public.reading_bingo_games set game=$1 returning first_bingo_on::text as day,bingo_completed_on as dates',
          [game]
        )
      ).rows[0];
    const grid = threeLines(3);
    const one = grid.map((t, i) => ({ ...t, read: i < 3 }));
    const two = grid.map((t, i) => ({ ...t, read: i < 6 }));
    const first = await save({ boards: { 3: two }, challenge: one });
    expect(first.day).toBeTruthy();
    expect(first.dates).toEqual({});
    expect((await save({ challenge: Array(64).fill(null) })).dates).toEqual({});
    const won = await save({ boards: { 3: grid }, challenge: one });
    expect(won.dates).toEqual({ 3: first.day });
    expect(await save({ boards: { 3: one } })).toEqual(won);
  } finally {
    await db.exec('rollback');
  }
});
it.each([3, 4, 5, 6, 7, 8])(
  '%i× 최소 3줄과 대각선 교차 판정을 화면과 맞춘다',
  async (n) => {
    const grid = threeLines(n);
    expect(score(grid).read).toBe(3 * n - 3);
    for (const board of [
      grid,
      grid.slice().reverse(),
      grid.map((t, i) => ({
        ...t,
        read:
          i < n || i % (n + 1) === 0 || (i % (n - 1) === 0 && i <= n * (n - 1)),
      })),
      grid.map((t, i) => ({ ...t, read: i < 2 * n })),
    ]) {
      const {
        rows: [row],
      } = await db.query<{ lines: number }>(
        'select public.reading_bingo_line_count($1::jsonb) as lines',
        [JSON.stringify(board)]
      );
      expect(row.lines).toBe(score(board).wins.length);
    }
  }
);

it.each([3, 4, 5, 6, 7, 8])(
  '%i× 배지는 한 판에서 크기만큼 줄을 완성해야 받는다',
  async (n) => {
    for (const challenge of [true, false]) {
      await db.exec('begin; reset role;');
      try {
        await db.query('insert into auth.users values ($1)', [prior]);
        await db.exec(`set role authenticated; set test.reader_id='${prior}';`);
        await insert(prior);
        const save = async (reached: boolean) => {
          const grid = rowsAndColumn(n, reached);
          const game = challenge
            ? { challenge: grid }
            : { boards: { [n]: grid } };
          const result = await db.query<{ dates: Record<string, string> }>(
            'update public.reading_bingo_games set game=$1 returning bingo_completed_on as dates',
            [game]
          );
          return result.rows[0].dates;
        };
        expect(await save(false)).toEqual({});
        const earned = await save(true);
        expect(earned).toEqual({
          [n]: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
        });
        expect(await save(false)).toEqual(earned);
      } finally {
        await db.exec('rollback');
      }
    }
  }
);

it('저장과 배지 판정에 본인의 해당 연도 완독만 한 번씩 인정한다', async () => {
  await db.exec('begin;reset role;');
  try {
    const check = migration('20261221053500_reading_bingo_records').replace(
      "extract(year from now() at time zone 'Asia/Seoul')",
      String(year)
    );
    await db.exec(`
   create table public.books(id uuid primary key default gen_random_uuid(), user_id uuid, isbn text,title text,status text,completed_date date,completed_year int);
   grant select on public.books to authenticated;
   insert into auth.users values ('${prior}');
   insert into public.books(user_id,isbn,title,status,completed_year)
    select '${prior}','i'||i,'책 '||i,'completed',${year} from generate_series(1,6) i;
   insert into public.books(user_id,isbn,title,status,completed_year) values
   ('${other}','i7','다른 회원','completed',${year}),('${prior}','i8','작년 책','completed',${year - 1}),('${prior}','i9','미완독','want_to_read',${year});
   ${check}
   set role authenticated;set test.reader_id='${prior}';
 `);
    await insert(prior);
    const board = Array.from({ length: 9 }, (_, i) => ({
      ...manualTile('책' + (i + 1)),
      read: i < 6,
    }));
    const save = (challenge: typeof board) =>
      db.query<{ dates: Record<string, string> }>(
        'update public.reading_bingo_games set game=$1 returning bingo_completed_on as dates',
        [{ challenge }]
      );
    for (const title of ['없는 책', '다른 회원', '작년 책', '미완독', '책2']) {
      await db.exec('savepoint invalid');
      await expect(
        save(board.map((tile, i) => (i === 0 ? { ...tile, title } : tile)))
      ).rejects.toMatchObject({ code: '23514' });
      await db.exec('rollback to invalid');
    }
    board[0] = {
      ...board[0],
      id: 'wish-id',
      isbn: 'i1',
      title: '표지의 원래 제목',
    };
    board[8] = { ...board[8], id: 'wish-id-2', isbn: 'i4', read: true };
    board[3].read = false;
    const res = await save(board);
    expect(res.rows[0].dates['3']).toBeTruthy();
  } finally {
    await db.exec('rollback');
  }
}, 15000);

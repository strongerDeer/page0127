import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, expect, it } from 'vitest';

const db = new PGlite();
const member = '00000000-0000-0000-0000-000000000001';
const migration = readFileSync(
  new URL(
    '../../../../../supabase/migrations/20261212104500_auth_entry_events.sql',
    import.meta.url
  ),
  'utf8'
);
const insert = (kind: string, path = '/sentence') =>
  db.query(
    'insert into public.auth_entry_events (user_id, kind, source, page_path) values ($1, $2, $3, $4)',
    [member, kind, 'sentence_join', path]
  );

beforeAll(async () => {
  await db.exec(`
    create role anon;
    create role authenticated;
    create role service_role bypassrls;
    create table public.profiles (id uuid primary key);
    insert into public.profiles values ('${member}');
  `);
  await db.exec(migration);
});
afterAll(() => db.close());

it('서버만 집계 테이블을 읽고 기록할 수 있다', async () => {
  for (const role of ['anon', 'authenticated']) {
    await db.exec(`set role ${role}`);
    await expect(insert('existing_login')).rejects.toThrow(/permission denied/);
    await expect(
      db.query('select * from public.auth_entry_events')
    ).rejects.toThrow(/permission denied/);
    await db.exec('reset role');
  }
});

it('로그인 횟수는 계속 기록되며 신규 가입 완료는 회원당 한 번이다', async () => {
  await db.exec('set role service_role');
  try {
    await insert('existing_login');
    await insert('existing_login');
    await insert('signup_completed');
    await expect(insert('signup_completed')).rejects.toThrow(/duplicate key/);
    await expect(insert('existing_login', '/books/add')).rejects.toThrow(
      /auth_entry_source_path/
    );
    const result = await db.query(
      'select kind, count(*)::int as count from public.auth_entry_events group by kind order by kind'
    );
    expect(result.rows).toEqual([
      { kind: 'existing_login', count: 2 },
      { kind: 'signup_completed', count: 1 },
    ]);
  } finally {
    await db.exec('reset role');
  }
});

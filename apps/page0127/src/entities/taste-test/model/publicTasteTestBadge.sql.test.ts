import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

const db = new PGlite();
const owner = '00000000-0000-0000-0000-000000000001';
const visitor = '00000000-0000-0000-0000-000000000002';
const latestPublic = '00000000-0000-0000-0000-000000000102';
const olderPublic = '00000000-0000-0000-0000-000000000101';

const migration = (name: string) =>
  readFileSync(
    new URL(`../../../../../../supabase/migrations/${name}`, import.meta.url),
    'utf8'
  );

const asRole = async <T>(
  uid: string | null,
  read: () => Promise<T>
): Promise<T> => {
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [
    uid ?? '',
  ]);
  await db.exec(uid ? 'set role authenticated' : 'set role anon');
  try {
    return await read();
  } finally {
    await db.exec('reset role');
  }
};

const readBadge = async (userId = owner) =>
  (
    await db.query('select * from public.get_public_taste_test_badge($1)', [
      userId,
    ])
  ).rows;

beforeAll(async () => {
  await db.exec(`
    create role anon;
    create role authenticated;
    create schema auth;
    grant usage on schema auth to anon, authenticated;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
    $$;
    create function public.block_demo_writes() returns trigger language plpgsql as $$
      begin return null; end
    $$;
  `);
  await db.query('insert into auth.users values ($1), ($2)', [owner, visitor]);
  await db.exec(migration('20261203001000_taste_test_results.sql'));
  await db.exec(migration('20270102224500_public_taste_test_badge.sql'));
}, 30_000);

beforeEach(async () => {
  await db.exec('truncate public.taste_test_results');
  await db.query(
    `
    insert into public.taste_test_results (id, user_id, type_slug, answers, is_public, created_at)
    values
      ($1, $3, 'style', '111111111111', true, '2027-01-01T00:00:00Z'),
      ($2, $3, 'habit', '222222222222', true, '2027-01-01T00:00:00Z'),
      ('00000000-0000-0000-0000-000000000103', $3, 'pause', '333333333333', false, '2027-01-01T01:00:00Z'),
      ('00000000-0000-0000-0000-000000000104', $4, 'kindness', '444444444444', false, '2027-01-01T02:00:00Z')
  `,
    [olderPublic, latestPublic, owner, visitor]
  );
});

afterAll(async () => {
  await db.close();
});

describe('공개 독서 성향 배지 권한', () => {
  it.each([null, visitor, owner])(
    '같은 최신 공개 유형만 반환한다 (%s)',
    async (uid) => {
      await asRole(uid, async () => {
        expect(await readBadge()).toEqual([{ type_slug: 'habit' }]);
        expect(await readBadge(visitor)).toEqual([]);
      });
    }
  );

  it('비회원은 원본을 읽을 권한이 없고 다른 회원은 본인 행만 읽는다', async () => {
    await expect(
      asRole(null, () =>
        db.query('select answers from public.taste_test_results')
      )
    ).rejects.toMatchObject({ code: '42501' });

    await asRole(visitor, async () => {
      const { rows } = await db.query(
        'select answers from public.taste_test_results'
      );
      expect(rows).toEqual([{ answers: '444444444444' }]);
      const update = await db.query(
        'update public.taste_test_results set is_public = false where id = $1 returning id',
        [latestPublic]
      );
      expect(update.rows).toEqual([]);
    });
  });

  it('본인 과거 답안·저장·공개 전환이 유지되고 공개 목록은 즉시 갱신된다', async () => {
    await asRole(owner, async () => {
      const { rows } = await db.query(
        'select answers from public.taste_test_results order by id'
      );
      expect(rows).toEqual([
        { answers: '111111111111' },
        { answers: '222222222222' },
        { answers: '333333333333' },
      ]);
      const inserted = await db.query(
        "insert into public.taste_test_results (user_id, type_slug, answers) values ($1, 'character', '111111111111') returning is_public",
        [owner]
      );
      expect(inserted.rows).toEqual([{ is_public: false }]);
      await db.query(
        'update public.taste_test_results set is_public = false where id = $1',
        [latestPublic]
      );
    });
    expect(await asRole(null, () => readBadge())).toEqual([
      { type_slug: 'style' },
    ]);
    await asRole(owner, () =>
      db.query(
        'update public.taste_test_results set is_public = false where id = $1',
        [olderPublic]
      )
    );
    expect(await asRole(visitor, () => readBadge())).toEqual([]);
    await asRole(owner, () =>
      db.query(
        'update public.taste_test_results set is_public = true where id = $1',
        [latestPublic]
      )
    );
    expect(await asRole(null, () => readBadge())).toEqual([
      { type_slug: 'habit' },
    ]);
  });
});

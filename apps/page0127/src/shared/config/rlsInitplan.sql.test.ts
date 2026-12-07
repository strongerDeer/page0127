import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

/**
 * RLS 정책의 auth.uid() 감싸기(20261207040000)를 실제 SQL 로 확인한다.
 * 정책 식만 바뀌고 누가 무엇을 볼 수 있는지는 그대로인지, 대상 밖 테이블은 손대지 않는지 본다.
 */
const db = new PGlite();
const me = '10000000-0000-0000-0000-000000000001';
const other = '10000000-0000-0000-0000-000000000002';

const migration = readFileSync(
  new URL(
    '../../../../../supabase/migrations/20261207040000_rls_initplan_hot_tables.sql',
    import.meta.url
  ),
  'utf8'
);

const policies = async () =>
  (
    await db.query<{
      tablename: string;
      policyname: string;
      qual: string | null;
      with_check: string | null;
    }>(
      `SELECT tablename, policyname, qual, with_check FROM pg_policies
       WHERE schemaname = 'public' ORDER BY tablename, policyname`
    )
  ).rows;

beforeAll(async () => {
  await db.exec(`
    CREATE ROLE authenticated;
    CREATE SCHEMA auth;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('test.uid', true), '')::uuid $$;
    CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql STABLE AS $$ SELECT 'authenticated'::text $$;
    CREATE TABLE public.books(id serial PRIMARY KEY, user_id uuid, is_public boolean);
    CREATE TABLE public.stories(id serial PRIMARY KEY, user_id uuid);
    ALTER TABLE public.books ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public.stories ENABLE ROW LEVEL SECURITY;
    CREATE POLICY read_books ON public.books FOR SELECT USING (is_public OR user_id = auth.uid());
    CREATE POLICY insert_books ON public.books FOR INSERT TO authenticated
      WITH CHECK (user_id = auth.uid() AND auth.role() = 'authenticated');
    CREATE POLICY update_books ON public.books FOR UPDATE
      USING (user_id = (select auth.uid())) WITH CHECK (user_id = auth.uid());
    CREATE POLICY own_stories ON public.stories FOR SELECT USING (user_id = auth.uid());
    GRANT USAGE ON SCHEMA public, auth TO authenticated;
    GRANT ALL ON public.books, public.stories TO authenticated;
    GRANT USAGE ON SEQUENCE public.books_id_seq TO authenticated;
    GRANT EXECUTE ON FUNCTION auth.uid(), auth.role() TO authenticated;
    INSERT INTO public.books(user_id, is_public) VALUES ('${me}', false), ('${other}', false), ('${other}', true);
  `);
  await db.exec(migration);
});
afterAll(() => db.close());

describe('RLS auth.uid() 감싸기', () => {
  it('대상 테이블의 맨 호출만 감싸고, 이미 감싼 호출·대상 밖 테이블은 그대로다', async () => {
    const rows = await policies();
    const books = rows.filter((r) => r.tablename === 'books');
    for (const r of books) {
      const text = `${r.qual ?? ''} ${r.with_check ?? ''}`;
      // 감싸지 않은 auth.uid()/auth.role() 이 남아 있지 않아야 한다
      expect(
        text.replace(/\( SELECT auth\.(uid|role)\(\) AS \1\)/g, '')
      ).not.toMatch(/auth\.(uid|role)\(\)/);
    }
    // 이미 감싼 것을 한 번 더 감싸지 않는다
    const update = books.find((r) => r.policyname === 'update_books');
    expect(update?.qual).not.toMatch(/SELECT \( SELECT/);
    const stories = rows.find((r) => r.tablename === 'stories');
    expect(stories?.qual).toBe('(user_id = auth.uid())');
  });

  it('누가 무엇을 볼 수 있는지는 그대로다', async () => {
    await db.exec(
      `SELECT set_config('test.uid','${me}',false); SET ROLE authenticated;`
    );
    const visible = await db.query<{ user_id: string; is_public: boolean }>(
      'SELECT user_id, is_public FROM public.books ORDER BY id'
    );
    expect(visible.rows).toEqual([
      { user_id: me, is_public: false },
      { user_id: other, is_public: true },
    ]);
    await expect(
      db.query(
        `INSERT INTO public.books(user_id, is_public) VALUES ($1, false)`,
        [other]
      )
    ).rejects.toThrow();
    await db.query(
      `INSERT INTO public.books(user_id, is_public) VALUES ($1, false)`,
      [me]
    );
    await db.exec('RESET ROLE');
  });
});

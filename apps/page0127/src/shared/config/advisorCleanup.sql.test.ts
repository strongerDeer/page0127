import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

/**
 * Supabase Advisor 경고 정리 ②③④(20261207030000)를 실제 SQL 로 확인한다.
 * storage·auth 는 필요한 만큼만 흉내 내고, 운영에 있던 버킷 SELECT 정책 이름을 그대로 만든 뒤 적용한다.
 */
const db = new PGlite();
const me = '10000000-0000-0000-0000-000000000001';
const other = '10000000-0000-0000-0000-000000000002';

const migration = readFileSync(
  new URL(
    '../../../../../supabase/migrations/20261207030000_advisor_storage_search_path_graphql.sql',
    import.meta.url
  ),
  'utf8'
);

const as = async (role: 'anon' | 'authenticated', uid = '') => {
  await db.exec('RESET ROLE');
  await db.exec(`SELECT set_config('test.uid','${uid}',false);`);
  await db.exec(`SET ROLE ${role}`);
};

beforeAll(async () => {
  await db.exec(`
    CREATE ROLE authenticated; CREATE ROLE anon;
    CREATE SCHEMA auth;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('test.uid', true), '')::uuid $$;
    CREATE SCHEMA storage;
    CREATE TABLE storage.objects(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), bucket_id text, name text);
    CREATE FUNCTION storage.foldername(name text) RETURNS text[] LANGUAGE sql IMMUTABLE AS $$
      SELECT (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
    CREATE FUNCTION storage.filename(name text) RETURNS text LANGUAGE sql IMMUTABLE AS $$
      SELECT (string_to_array(name, '/'))[array_length(string_to_array(name, '/'), 1)] $$;
    ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
    CREATE POLICY "Public Access" ON storage.objects FOR SELECT USING (bucket_id = 'profiles');
    CREATE POLICY "Public read for book covers" ON storage.objects FOR SELECT USING (bucket_id = 'book-covers');
    CREATE POLICY "Public read for banner art" ON storage.objects FOR SELECT USING (bucket_id = 'banner-art');
    CREATE POLICY "Public read for story images" ON storage.objects FOR SELECT USING (bucket_id = 'story-images');
    CREATE POLICY "Public read for book event posters" ON storage.objects FOR SELECT USING (bucket_id = 'book-event-posters');
    CREATE POLICY "Users can delete own files" ON storage.objects FOR DELETE USING (
      bucket_id = 'profiles' AND (storage.foldername(name))[1] = 'avatars'
      AND (auth.uid())::text = split_part(storage.filename(name), '_', 1));
    GRANT USAGE ON SCHEMA storage, auth, public TO authenticated, anon;
    GRANT SELECT, DELETE ON storage.objects TO authenticated, anon;
    GRANT EXECUTE ON FUNCTION auth.uid() TO authenticated, anon;
    INSERT INTO storage.objects(bucket_id, name) VALUES
      ('profiles', 'avatars/${me}_1.webp'),
      ('profiles', 'avatars/${other}_1.webp'),
      ('book-covers', 'manual/${me}/a.webp'),
      ('banner-art', 'a.webp');

    CREATE FUNCTION public.loose() RETURNS int LANGUAGE sql AS $$ SELECT 1 $$;
    CREATE FUNCTION public.fixed() RETURNS int LANGUAGE sql SET search_path = '' AS $$ SELECT 2 $$;
  `);
  await db.exec(migration);
});
afterAll(() => db.close());

describe('Advisor 경고 정리 ②③④', () => {
  it('비로그인은 어느 공개 버킷의 파일 목록도 볼 수 없다', async () => {
    await as('anon');
    const rows = await db.query('SELECT name FROM storage.objects');
    expect(rows.rows).toHaveLength(0);
  });

  it('로그인 사용자는 자기 프로필 사진만 보이고, 지울 수 있다', async () => {
    await as('authenticated', me);
    const rows = await db.query<{ name: string }>(
      'SELECT name FROM storage.objects'
    );
    expect(rows.rows.map((r) => r.name)).toEqual([`avatars/${me}_1.webp`]);
    const deleted = await db.query(
      `DELETE FROM storage.objects WHERE name = $1 RETURNING name`,
      [`avatars/${me}_1.webp`]
    );
    expect(deleted.rows).toHaveLength(1);
    const notMine = await db.query(
      `DELETE FROM storage.objects WHERE name = $1 RETURNING name`,
      [`avatars/${other}_1.webp`]
    );
    expect(notMine.rows).toHaveLength(0);
  });

  it('search_path 없던 함수만 고정되고, 이미 고정된 함수는 그대로다', async () => {
    await db.exec('RESET ROLE');
    const rows = await db.query<{ proname: string; proconfig: string[] }>(
      `SELECT proname, proconfig FROM pg_proc
       WHERE proname IN ('loose', 'fixed') ORDER BY proname`
    );
    expect(rows.rows).toEqual([
      { proname: 'fixed', proconfig: ['search_path=""'] },
      { proname: 'loose', proconfig: ['search_path=public, extensions'] },
    ]);
  });
});

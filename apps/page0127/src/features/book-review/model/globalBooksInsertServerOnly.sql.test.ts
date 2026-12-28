import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

/**
 * 공용 도서 쓰기는 서버만(20261207020000_global_books_insert_server_only.sql)을 실제 SQL 로 확인한다.
 *
 * 지키려는 것: 로그인한 사용자가 REST 로 실제 서점 ISBN 을 먼저 넣어 자리를 차지하는 일(ISBN 선점)을
 * global_books 직접 INSERT 와 books 트리거 우회 두 길 모두에서 막고, 앱의 정상 흐름은 그대로 둔다.
 * 운영과 같은 순서로 앞선 검수·표지 마이그레이션을 먼저 적용한다.
 */
const db = new PGlite();
const me = '10000000-0000-0000-0000-000000000001';
const realIsbn = '9788936434120';

const migration = (name: string) =>
  readFileSync(
    new URL(`../../../../../../supabase/migrations/${name}`, import.meta.url),
    'utf8'
  );

/** 실제 DB 역할로 바꾼다 — 권한(GRANT)·RLS 까지 같이 확인하려고 */
const as = async (role: 'authenticated' | 'service_role') => {
  await db.exec('RESET ROLE');
  await db.exec(
    `SELECT set_config('test.uid','${role === 'authenticated' ? me : ''}',false), set_config('test.role','${role}',false);`
  );
  await db.exec(`SET ROLE ${role}`);
};

const errorOf = async (sql: string, params: unknown[] = []) => {
  try {
    await db.query(sql, params);
    return null;
  } catch (error) {
    return error as { code?: string; message: string };
  }
};

const insertReading = (isbn: string) =>
  db.query(
    `INSERT INTO public.books(user_id,isbn,title,author,source,is_public)
     VALUES ($1,$2,'책','저자','manual',true)`,
    [me, isbn]
  );

beforeAll(async () => {
  await db.exec(`
    CREATE ROLE authenticated; CREATE ROLE anon; CREATE ROLE service_role BYPASSRLS;
    CREATE SCHEMA auth;
    CREATE TABLE auth.users(id uuid PRIMARY KEY);
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('test.uid', true), '')::uuid $$;
    CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('test.role', true), '') $$;

    CREATE SCHEMA storage;
    CREATE TABLE storage.buckets(id text PRIMARY KEY, name text, public boolean);
    CREATE TABLE storage.objects(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), bucket_id text, name text);
    CREATE FUNCTION storage.foldername(name text) RETURNS text[] LANGUAGE sql IMMUTABLE AS $$
      SELECT (string_to_array(name, '/'))[1:array_length(string_to_array(name, '/'), 1) - 1] $$;
    CREATE FUNCTION storage.filename(name text) RETURNS text LANGUAGE sql IMMUTABLE AS $$
      SELECT (string_to_array(name, '/'))[array_length(string_to_array(name, '/'), 1)] $$;
    ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;

    CREATE TABLE public.global_books(
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(), isbn text UNIQUE NOT NULL,
      title text NOT NULL, author text, publisher text, sub_title text, description text,
      pub_date date, category text, cover_image text, spine_image text, back_image text,
      provider_item_id text, source text NOT NULL DEFAULT 'yes24', created_at timestamptz DEFAULT now());
    CREATE TABLE public.books(
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid, isbn text, title text,
      author text, publisher text, sub_title text, description text, pub_date date,
      category text, cover_image text, spine_image text, provider_item_id text,
      source text, is_public boolean DEFAULT true, rating int, created_at timestamptz DEFAULT now());
    CREATE TABLE public.activities(id uuid PRIMARY KEY, user_id uuid, book_id uuid);

    -- 운영의 처음 상태(20240630000000): 전체 공개 읽기 + 로그인 사용자 INSERT 허용
    ALTER TABLE public.global_books ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public.books ENABLE ROW LEVEL SECURITY;
    CREATE POLICY "Allow public read access" ON public.global_books FOR SELECT USING (true);
    CREATE POLICY "Allow authenticated insert" ON public.global_books FOR INSERT TO authenticated WITH CHECK (true);
    CREATE POLICY own_books ON public.books FOR ALL TO authenticated
      USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
  `);
  await db.exec(migration('20261027000000_sync_global_spine_image.sql'));
  await db.exec(migration('20261028000000_book_catalog_review.sql'));
  await db.exec(migration('20261101000100_manual_book_cover_upload.sql'));
  await db.exec(
    migration('20261104000000_catalog_guard_allow_account_deletion.sql')
  );
  await db.exec(migration('20261104000100_catalog_guard_allow_spine_sync.sql'));
  // 운영의 전체 권한 부여(20260724000000)를 흉내 낸 뒤 새 마이그레이션이 다시 거둬들이는지 본다
  await db.exec(`
    GRANT USAGE ON SCHEMA public, auth, storage TO authenticated, anon, service_role;
    GRANT ALL ON ALL TABLES IN SCHEMA public TO authenticated, anon, service_role;
    GRANT EXECUTE ON FUNCTION auth.uid(), auth.role() TO authenticated, anon, service_role;
  `);
  await db.exec(
    migration('20261207020000_global_books_insert_server_only.sql')
  );
  await db.exec(migration('20261228125000_catalog_book_series.sql'));
});
afterAll(() => db.close());
beforeEach(async () => {
  await db.exec('RESET ROLE');
  await db.exec(`
    SELECT set_config('test.role','service_role',false);
    DELETE FROM public.books; DELETE FROM public.global_books; DELETE FROM auth.users;
    INSERT INTO auth.users VALUES ('${me}');
  `);
});

describe('공용 도서 쓰기는 서버만', () => {
  it('connects an existing reading to newly saved series data without changing the reading', async () => {
    await as('service_role');
    await db.query(
      "INSERT INTO public.global_books(isbn,title,source,review_status) VALUES ($1,'책','yes24','approved')",
      [realIsbn]
    );
    await as('authenticated');
    await insertReading(realIsbn);
    const seriesQuery =
      'SELECT b.id, s.series_name, s.series_volume FROM public.books b LEFT JOIN LATERAL public.reading_catalog_series(b) s ON true WHERE b.isbn = $1';
    const before = await db.query<{ id: string; series_name: string | null }>(
      seriesQuery,
      [realIsbn]
    );
    expect(before.rows[0].series_name).toBeNull();

    await as('service_role');
    await db.query(
      "UPDATE public.global_books SET series_name = '전집', series_publisher = '출판사', series_volume = 10 WHERE isbn = $1",
      [realIsbn]
    );
    await as('authenticated');
    const after = await db.query(seriesQuery, [realIsbn]);
    expect(after.rows).toEqual([
      { id: before.rows[0].id, series_name: '전집', series_volume: 10 },
    ]);
  });

  it('keeps a pending manual catalog series private and rejects direct series updates', async () => {
    await as('service_role');
    await db.query(
      "INSERT INTO public.global_books(isbn,title,author,source,review_status,submitted_by,series_name,series_publisher) VALUES ($1,'등록 도서','저자','manual','pending',$2,'비공개 시리즈','출판사')",
      [realIsbn, me]
    );
    await as('authenticated');
    await insertReading(realIsbn);
    expect(
      (
        await errorOf(
          "UPDATE public.global_books SET series_name = '가짜' WHERE isbn = $1",
          [realIsbn]
        )
      )?.code
    ).toBe('42501');
    await db.exec(
      "SELECT set_config('test.uid','',false), set_config('test.role','anon',false); SET ROLE anon;"
    );
    const notVisible = await db.query(
      'SELECT series_name FROM public.global_books WHERE isbn = $1',
      [realIsbn]
    );
    expect(notVisible.rows).toEqual([]);
  });

  it('사용자는 global_books 에 직접 INSERT 할 수 없다', async () => {
    await as('authenticated');
    const error = await errorOf(
      `INSERT INTO public.global_books(isbn,title) VALUES ($1,'선점')`,
      [realIsbn]
    );
    expect(error?.code).toBe('42501');
  });

  it('카탈로그에 없는 실제 ISBN 으로 books 를 넣어 우회 선점할 수 없다', async () => {
    await as('authenticated');
    const error = await errorOf(
      `INSERT INTO public.books(user_id,isbn,title,author,source,is_public)
       VALUES ($1,$2,'책','저자','manual',true)`,
      [me, realIsbn]
    );
    expect(error?.code).toBe('23503');
    await as('service_role');
    const left = await db.query(
      'SELECT 1 FROM public.global_books WHERE isbn = $1',
      [realIsbn]
    );
    expect(left.rows).toHaveLength(0);
  });

  it('manual: 가짜 ISBN 은 예전처럼 검수 대기 카탈로그가 만들어진다', async () => {
    await as('authenticated');
    await insertReading('manual:00000000-0000-0000-0000-000000000001');
    await as('service_role');
    const g = await db.query<{ review_status: string; submitted_by: string }>(
      `SELECT review_status, submitted_by FROM public.global_books
       WHERE isbn = 'manual:00000000-0000-0000-0000-000000000001'`
    );
    expect(g.rows[0]).toEqual({ review_status: 'pending', submitted_by: me });
  });

  it('서버(관리자 키)가 넣은 직접 등록은 제출자·검수 대기가 그대로 남고, 그 뒤 기록도 담긴다', async () => {
    await as('service_role');
    await db.query(
      `INSERT INTO public.global_books(isbn,title,author,source,review_status,submitted_by)
       VALUES ($1,'독립 출판 책','저자','manual','pending',$2)`,
      [realIsbn, me]
    );
    await as('authenticated');
    await insertReading(realIsbn);
    const b = await db.query<{
      catalog_review_status: string;
      is_public: boolean;
    }>(
      'SELECT catalog_review_status, is_public FROM public.books WHERE isbn = $1',
      [realIsbn]
    );
    expect(b.rows[0]).toEqual({
      catalog_review_status: 'pending',
      is_public: false,
    });
    await as('service_role');
    const g = await db.query<{ submitted_by: string; source: string }>(
      'SELECT submitted_by, source FROM public.global_books WHERE isbn = $1',
      [realIsbn]
    );
    expect(g.rows[0]).toEqual({ submitted_by: me, source: 'manual' });
  });

  it('서점 책이 카탈로그에 있으면 사용자 기록은 그대로 담긴다', async () => {
    await as('service_role');
    await db.query(
      `INSERT INTO public.global_books(isbn,title,source,review_status)
       VALUES ($1,'서점 책','yes24','approved')`,
      [realIsbn]
    );
    await as('authenticated');
    await insertReading(realIsbn);
    const b = await db.query<{ title: string; catalog_review_status: string }>(
      'SELECT title, catalog_review_status FROM public.books WHERE isbn = $1',
      [realIsbn]
    );
    expect(b.rows[0]).toEqual({
      title: '서점 책',
      catalog_review_status: 'approved',
    });
  });

  it('카탈로그가 지워진 옛 기록도 ISBN 을 안 바꾸는 수정은 막히지 않는다', async () => {
    await as('service_role');
    await db.query(
      `INSERT INTO public.global_books(isbn,title,source,review_status)
       VALUES ($1,'서점 책','yes24','approved')`,
      [realIsbn]
    );
    await as('authenticated');
    await insertReading(realIsbn);
    await as('service_role');
    await db.query('DELETE FROM public.global_books WHERE isbn = $1', [
      realIsbn,
    ]);
    await as('authenticated');
    const error = await errorOf(
      'UPDATE public.books SET rating = 5 WHERE isbn = $1',
      [realIsbn]
    );
    expect(error).toBeNull();
  });
});

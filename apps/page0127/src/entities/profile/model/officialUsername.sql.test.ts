import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

/**
 * 공식 아이디 'page0127' 규칙(20261205040000_official_username_page0127.sql)을
 * 실제 SQL 로 확인한다.
 *
 * 지킬 것
 *   · 일반 사용자(authenticated)는 브라우저에서 직접 UPDATE 해도 page0127·예약어를 못 넣는다
 *   · 운영자(service_role, SQL 편집기의 postgres)는 page0127 만 붙일 수 있다
 *   · 공식 계정이 아이디를 그대로 둔 채 저장하는 것은 막지 않는다
 */
const db = new PGlite();
const me = '20000000-0000-0000-0000-000000000001';
const official = '20000000-0000-0000-0000-000000000002';

const migration = (name: string) =>
  readFileSync(
    new URL(`../../../../../../supabase/migrations/${name}`, import.meta.url),
    'utf8'
  );

/** 최신 is_reserved_username() 정의만 떼어 온다 (같은 파일의 다른 테이블은 필요 없다) */
const reservedFunction = (): string => {
  const sql = migration('20261125000000_typing_records.sql');
  const match = sql.match(
    /CREATE OR REPLACE FUNCTION is_reserved_username[\s\S]*?\$\$;/
  );
  if (!match) throw new Error('is_reserved_username() 정의를 찾지 못했다');
  return match[0];
};

/** 그 사용자로 로그인한 것처럼 — PostgREST 는 authenticated 역할로 바꿔 실행한다 */
const asUser = (uid: string) =>
  db.exec(
    `RESET ROLE; SELECT set_config('test.uid','${uid}',false); SELECT set_config('test.role','authenticated',false); SET ROLE authenticated;`
  );
/** service_role 키로 들어온 요청 */
const asServiceRole = () =>
  db.exec(
    `RESET ROLE; SELECT set_config('test.role','service_role',false); SET ROLE service_role;`
  );
/** 대시보드 SQL 편집기 — postgres 역할, JWT 없음 */
const asSqlEditor = () =>
  db.exec(`RESET ROLE; SELECT set_config('test.role','',false);`);

const setUsername = (id: string, username: string) =>
  db.query('UPDATE public.profiles SET username = $1 WHERE id = $2', [
    username,
    id,
  ]);

beforeAll(async () => {
  await db.exec(`
    CREATE ROLE authenticated; CREATE ROLE anon; CREATE ROLE service_role BYPASSRLS; -- Supabase 와 같이 RLS 를 건너뛴다
    CREATE SCHEMA auth;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('test.uid', true), '')::uuid $$;
    CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('test.role', true), '') $$;
    GRANT USAGE ON SCHEMA auth, public TO authenticated, anon, service_role;
    GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA auth TO authenticated, anon, service_role;
    CREATE TABLE public.profiles(
      id uuid PRIMARY KEY, username text, nickname text);
    CREATE UNIQUE INDEX profiles_username_lower_key ON public.profiles (lower(username));
    ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
    CREATE POLICY "own profile" ON public.profiles FOR ALL TO authenticated
      USING (auth.uid() = id) WITH CHECK (auth.uid() = id);
    -- Supabase 는 public 테이블 권한을 기본으로 준다 — 칸을 막는 것은 RLS 가 아니다
    GRANT SELECT, INSERT, UPDATE, DELETE ON public.profiles TO authenticated, anon;
    GRANT ALL ON public.profiles TO service_role;
  `);
  await db.exec(reservedFunction());
  // 지금 운영과 같은 상태: CHECK 제약이 걸려 있다
  await db.exec(`
    ALTER TABLE public.profiles ADD CONSTRAINT profiles_username_not_reserved
      CHECK (username IS NULL OR NOT is_reserved_username(username));
  `);
  await db.exec(migration('20261205040000_official_username_page0127.sql'));
});
afterAll(() => db.close());
beforeEach(async () => {
  await asSqlEditor();
  await db.exec(`
    DELETE FROM public.profiles;
    INSERT INTO public.profiles(id, username, nickname) VALUES
      ('${me}', 'reader_me', '나'),
      ('${official}', 'stronger_deer', '공식');
  `);
});

describe('일반 사용자', () => {
  it('브라우저에서 직접 UPDATE 해도 page0127 은 못 넣는다', async () => {
    await asUser(me);
    await expect(setUsername(me, 'page0127')).rejects.toMatchObject({
      code: '23514',
    });
  });

  it('대문자로 바꿔 넣어도 막힌다', async () => {
    await asUser(me);
    await expect(setUsername(me, 'Page0127')).rejects.toMatchObject({
      code: '23514',
    });
  });

  it('다른 예약어도 지금처럼 막힌다', async () => {
    await asUser(me);
    await expect(setUsername(me, 'admin')).rejects.toMatchObject({
      code: '23514',
    });
  });

  it('가입(INSERT) 때도 page0127 은 못 쓴다', async () => {
    const newcomer = '20000000-0000-0000-0000-000000000003';
    await asUser(newcomer);
    await expect(
      db.query('INSERT INTO public.profiles(id, username) VALUES ($1, $2)', [
        newcomer,
        'page0127',
      ])
    ).rejects.toMatchObject({ code: '23514' });
  });

  it('평범한 아이디로는 바꿀 수 있다', async () => {
    await asUser(me);
    await setUsername(me, 'reader_new');
    await asSqlEditor();
    const { rows } = await db.query<{ username: string }>(
      'SELECT username FROM public.profiles WHERE id = $1',
      [me]
    );
    expect(rows[0].username).toBe('reader_new');
  });
});

describe('운영자', () => {
  it('SQL 편집기(postgres)는 page0127 을 붙일 수 있다', async () => {
    await asSqlEditor();
    await setUsername(official, 'page0127');
    const { rows } = await db.query<{ username: string }>(
      'SELECT username FROM public.profiles WHERE id = $1',
      [official]
    );
    expect(rows[0].username).toBe('page0127');
  });

  it('service_role 도 page0127 을 붙일 수 있다', async () => {
    await asServiceRole();
    await setUsername(official, 'page0127');
    await asSqlEditor();
    const { rows } = await db.query<{ username: string }>(
      'SELECT username FROM public.profiles WHERE id = $1',
      [official]
    );
    expect(rows[0].username).toBe('page0127');
  });

  it('운영자라도 page0127 말고 다른 예약어는 못 붙인다', async () => {
    await asSqlEditor();
    await expect(setUsername(official, 'admin')).rejects.toMatchObject({
      code: '23514',
    });
  });
});

describe('공식 계정이 생긴 뒤', () => {
  beforeEach(async () => {
    await asSqlEditor();
    await setUsername(official, 'page0127');
  });

  it('공식 계정이 아이디를 그대로 둔 채 저장하는 건 막지 않는다', async () => {
    await asUser(official);
    await db.query(
      'UPDATE public.profiles SET username = $1, nickname = $2 WHERE id = $3',
      ['page0127', 'page0127.', official]
    );
    await db.query('UPDATE public.profiles SET nickname = $1 WHERE id = $2', [
      '공식 서재',
      official,
    ]);
    await asSqlEditor();
    const { rows } = await db.query<{ username: string; nickname: string }>(
      'SELECT username, nickname FROM public.profiles WHERE id = $1',
      [official]
    );
    expect(rows[0]).toEqual({ username: 'page0127', nickname: '공식 서재' });
  });
});

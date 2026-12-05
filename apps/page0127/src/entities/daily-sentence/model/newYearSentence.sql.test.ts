import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

/**
 * 1월 새해 묶음(20261205000000_daily_sentence_newyear_theme.sql)을 실제 SQL 로 확인한다.
 * now() 는 바꿀 수 없어서 날짜를 받는 pick_* 함수로 1월·2월을 흉내 낸다.
 */
const db = new PGlite();
const me = '10000000-0000-0000-0000-000000000001';
const plain1 = '20000000-0000-0000-0000-000000000001';
const plain2 = '20000000-0000-0000-0000-000000000002';
const ny1 = '30000000-0000-0000-0000-000000000001';
const ny2 = '30000000-0000-0000-0000-000000000002';
const NEW_YEAR = [ny1, ny2];
const PLAIN = [plain1, plain2];

const migration = (name: string) =>
  readFileSync(
    new URL(`../../../../../../supabase/migrations/${name}`, import.meta.url),
    'utf8'
  );

const asAdmin = () => db.exec('RESET ROLE;');

const pick = async (today: string) =>
  (
    await db.query<{ id: string | null }>(
      'SELECT public.pick_daily_sentence($1, $2::date) AS id',
      [me, today]
    )
  ).rows[0].id;

const pickPublic = async (key: string, today: string) =>
  (
    await db.query<{ id: string | null }>(
      'SELECT public.pick_public_sentence($1, $2::date) AS id',
      [key, today]
    )
  ).rows[0].id;

const drew = (date: string, id: string) =>
  db.exec(
    `INSERT INTO public.sentence_draws VALUES ('${me}','${date}','${id}')`
  );

beforeAll(async () => {
  await db.exec(`
    CREATE ROLE authenticated; CREATE ROLE anon;
    CREATE SCHEMA auth;
    CREATE TABLE auth.users(id uuid PRIMARY KEY);
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('test.uid', true), '')::uuid $$;
    GRANT USAGE ON SCHEMA auth, public TO authenticated, anon;
  `);
  await db.exec(migration('20261109000200_daily_sentences.sql'));
  await db.exec(migration('20261109000300_daily_sentence_cover.sql'));
  await db.exec(migration('20261124000300_public_daily_sentence.sql'));
  await db.exec(migration('20261205000000_daily_sentence_newyear_theme.sql'));
});
afterAll(() => db.close());
beforeEach(async () => {
  await asAdmin();
  await db.exec(`
    DELETE FROM public.sentence_draws; DELETE FROM public.daily_sentences; DELETE FROM auth.users;
    INSERT INTO auth.users VALUES ('${me}');
    INSERT INTO public.daily_sentences(id,text,book_title,theme) VALUES
      ('${plain1}','평소 하나','책 1',NULL),
      ('${plain2}','평소 둘','책 2',NULL),
      ('${ny1}','새해 하나','책 3','newyear'),
      ('${ny2}','새해 둘','책 4','newyear');
  `);
});

describe('pick_daily_sentence (회원)', () => {
  it('1월 첫 뽑기면 새해 묶음에서', async () => {
    for (let i = 0; i < 10; i += 1) {
      expect(NEW_YEAR).toContain(await pick('2027-01-05'));
    }
  });

  it('지난해 기록은 상관없다 — 올해 기록만 본다', async () => {
    await drew('2026-12-31', plain1);
    expect(NEW_YEAR).toContain(await pick('2027-01-01'));
  });

  it('올해 이미 뽑았으면(1월 둘째 뽑기) 평소 묶음', async () => {
    await drew('2027-01-01', ny1);
    for (let i = 0; i < 10; i += 1) {
      expect(PLAIN).toContain(await pick('2027-01-02'));
    }
  });

  it('2월 이후 첫 뽑기는 평소 묶음', async () => {
    for (let i = 0; i < 10; i += 1) {
      expect(PLAIN).toContain(await pick('2027-02-01'));
    }
  });

  it('평소에는 새해 묶음이 섞이지 않는다 — 평소 문장을 다 봤어도', async () => {
    await drew('2026-11-01', plain1);
    await drew('2026-11-02', plain2);
    for (let i = 0; i < 10; i += 1) {
      expect(PLAIN).toContain(await pick('2026-11-03'));
    }
  });

  it('새해 문장을 다 봤으면 1월 첫 뽑기도 평소 묶음에서', async () => {
    await drew('2026-01-01', ny1);
    await drew('2026-01-02', ny2);
    expect(PLAIN).toContain(await pick('2027-01-01'));
  });

  it('안 본 새해 문장을 먼저 고른다', async () => {
    await drew('2026-01-01', ny1);
    for (let i = 0; i < 5; i += 1) {
      expect(await pick('2027-01-03')).toBe(ny2);
    }
  });
});

describe('pick_public_sentence (비회원)', () => {
  it('1월이면 날마다 새해 묶음', async () => {
    for (const day of ['2027-01-01', '2027-01-15', '2027-01-31']) {
      for (let i = 0; i < 5; i += 1) {
        expect(NEW_YEAR).toContain(await pickPublic(`key_${i}_abcdef`, day));
      }
    }
  });

  it('1월이 아니면 평소 묶음', async () => {
    for (let i = 0; i < 5; i += 1) {
      expect(PLAIN).toContain(
        await pickPublic(`key_${i}_abcdef`, '2027-02-01')
      );
    }
  });

  it('새해 문장이 없으면 1월에도 평소 묶음', async () => {
    await db.exec(
      `UPDATE public.daily_sentences SET is_active = false WHERE theme = 'newyear'`
    );
    expect(PLAIN).toContain(await pickPublic('key_zz_abcdef', '2027-01-01'));
  });
});

describe('권한', () => {
  it('pick_* 는 로그인 사용자·비회원이 직접 부를 수 없다', async () => {
    await db.exec('SET ROLE authenticated;');
    await expect(pick('2027-01-01')).rejects.toThrow();
    await db.exec('RESET ROLE; SET ROLE anon;');
    await expect(pickPublic('key_aa_abcdef', '2027-01-01')).rejects.toThrow();
  });

  it('draw_* 는 문장의 theme 을 같이 돌려준다', async () => {
    await db.exec(
      `RESET ROLE; SELECT set_config('test.uid','${me}',false); SET ROLE authenticated;`
    );
    const { rows } = await db.query<{ theme: string | null }>(
      'SELECT theme FROM public.draw_daily_sentence()'
    );
    expect(rows).toHaveLength(1);
    expect([null, 'newyear']).toContain(rows[0].theme);
  });

  it('theme 칸은 newyear 또는 빈 값만', async () => {
    await expect(
      db.exec(
        `INSERT INTO public.daily_sentences(text,book_title,theme) VALUES ('x','y','summer')`
      )
    ).rejects.toThrow();
  });
});

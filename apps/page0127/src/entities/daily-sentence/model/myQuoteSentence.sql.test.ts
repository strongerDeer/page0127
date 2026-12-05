import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

/**
 * 내 문장 섞기(20261205010000_daily_sentence_my_quotes.sql)를 실제 SQL 로 확인한다.
 * now() 는 바꿀 수 없어서 날짜를 받는 pick_my_quote 로 "7일 뒤"·"30일 넘은" 을 흉내 낸다.
 */
const db = new PGlite();
const me = '10000000-0000-0000-0000-000000000001';
const other = '10000000-0000-0000-0000-000000000002';
const plain = '20000000-0000-0000-0000-000000000001';
const ny = '30000000-0000-0000-0000-000000000001';

const TODAY = '2027-03-10';
const OLD = '2026-10-01T00:00:00Z'; // TODAY 기준 30일 넘음
const NEW = '2027-03-01T00:00:00Z'; // 30일 안 됨

/** 책 글자(a=10, b=11 …) + 번호 → 문장 id */
const q = (book: string, n: number) =>
  `40000000-0000-0000-0000-00000000${book.charCodeAt(0) - 87}${n}0`;

const migration = (name: string) =>
  readFileSync(
    new URL(`../../../../../../supabase/migrations/${name}`, import.meta.url),
    'utf8'
  );

const asAdmin = () => db.exec('RESET ROLE;');
const asUser = (uid: string) =>
  db.exec(
    `RESET ROLE; SELECT set_config('test.uid','${uid}',false); SET ROLE authenticated;`
  );

const pick = async (today = TODAY) =>
  (
    await db.query<{ id: string | null }>(
      'SELECT public.pick_my_quote($1, $2::date) AS id',
      [me, today]
    )
  ).rows[0].id;

const addQuote = (book: string, n: number, at = OLD, user = me) =>
  db.exec(
    `INSERT INTO public.book_quotes(id,user_id,isbn,text,created_at) VALUES ('${q(book, n)}','${user}','isbn-${book}','${book}${n} 문장','${at}')`
  );

const drewQuote = (date: string, book: string, n: number) =>
  db.exec(
    `INSERT INTO public.sentence_draws(user_id,draw_date,quote_id) VALUES ('${me}','${date}','${q(book, n)}')`
  );
const drewPlain = (date: string) =>
  db.exec(
    `INSERT INTO public.sentence_draws(user_id,draw_date,sentence_id) VALUES ('${me}','${date}','${plain}')`
  );

const bookOf = (id: string | null) =>
  id === null ? null : String.fromCharCode(Number(id.slice(-4, -2)) + 87);

beforeAll(async () => {
  await db.exec(`
    CREATE ROLE authenticated; CREATE ROLE anon;
    CREATE SCHEMA auth;
    CREATE TABLE auth.users(id uuid PRIMARY KEY);
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$ SELECT nullif(current_setting('test.uid', true), '')::uuid $$;
    GRANT USAGE ON SCHEMA auth, public TO authenticated, anon;
    CREATE TABLE public.books(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), user_id uuid, isbn text, title text, author text, cover_image text, created_at timestamptz DEFAULT now());
    CREATE TABLE public.global_books(isbn text PRIMARY KEY, title text, author text, cover_image text);
  `);
  await db.exec(migration('20261109000100_book_quotes.sql'));
  await db.exec(migration('20261204030000_book_quotes_text_1000.sql'));
  await db.exec(migration('20261109000200_daily_sentences.sql'));
  await db.exec(migration('20261109000300_daily_sentence_cover.sql'));
  await db.exec(migration('20261124000300_public_daily_sentence.sql'));
  await db.exec(migration('20261205000000_daily_sentence_newyear_theme.sql'));
  await db.exec(migration('20261205010000_daily_sentence_my_quotes.sql'));
});
afterAll(() => db.close());
beforeEach(async () => {
  await asAdmin();
  await db.exec(`
    DELETE FROM public.sentence_draws; DELETE FROM public.book_quotes; DELETE FROM public.daily_sentences;
    DELETE FROM public.books; DELETE FROM public.global_books; DELETE FROM auth.users;
    INSERT INTO auth.users VALUES ('${me}'), ('${other}');
    INSERT INTO public.daily_sentences(id,text,book_title,theme) VALUES
      ('${plain}','평소 문장','평소 책',NULL),
      ('${ny}','새해 문장','새해 책','newyear');
  `);
});

/** 책 a·b·c 에 30일 넘은 문장 하나씩 — 섞을 수 있는 최소 조건 */
const threeBooks = async () => {
  await addQuote('a', 1);
  await addQuote('b', 1);
  await addQuote('c', 1);
};

describe('pick_my_quote — 언제 섞나', () => {
  it('30일 넘은 문장이 있는 책이 3권이면 섞는다', async () => {
    await threeBooks();
    expect(await pick()).not.toBeNull();
  });

  it('3권 미만이면 섞지 않는다', async () => {
    await addQuote('a', 1);
    await addQuote('b', 1);
    await addQuote('c', 1, NEW); // 30일 안 된 책은 세지 않는다
    expect(await pick()).toBeNull();
  });

  it('남의 문장은 세지도 고르지도 않는다', async () => {
    await addQuote('a', 1);
    await addQuote('b', 1);
    await addQuote('c', 1, OLD, other);
    expect(await pick()).toBeNull();
  });

  it('마지막 내 문장에서 7일이 안 지났으면 아님, 7일째면 다시', async () => {
    await threeBooks();
    await drewQuote('2027-03-04', 'a', 1);
    expect(await pick('2027-03-10')).toBeNull(); // 6일
    expect(await pick('2027-03-11')).not.toBeNull(); // 7일
  });

  it('평소 문장 날은 일주일 계산에 들어가지 않는다', async () => {
    await threeBooks();
    await drewPlain('2027-03-09');
    expect(await pick()).not.toBeNull();
  });

  it('삭제된 내 문장 날(둘 다 NULL)도 일주일 계산에 들어간다', async () => {
    await threeBooks();
    await addQuote('d', 1);
    await drewQuote('2027-03-08', 'd', 1);
    await db.exec(`DELETE FROM public.book_quotes WHERE id='${q('d', 1)}'`);
    expect(await pick()).toBeNull();
  });
});

describe('pick_my_quote — 무엇을 고르나', () => {
  it('한 번도 안 나온 책부터', async () => {
    await threeBooks();
    await drewQuote('2027-01-10', 'a', 1);
    await drewQuote('2027-01-20', 'b', 1);
    expect(bookOf(await pick())).toBe('c');
  });

  it('최근 4번 안에 나온 책은 건너뛴다 — 더 오래 안 나왔어도', async () => {
    for (const b of ['a', 'b', 'c', 'd', 'e']) await addQuote(b, 1);
    // e 가 가장 오래전, 그 뒤 a b c d 순서 → 최근 4번 = a b c d
    await drewQuote('2027-01-01', 'e', 1);
    await drewQuote('2027-01-10', 'a', 1);
    await drewQuote('2027-01-20', 'b', 1);
    await drewQuote('2027-01-30', 'c', 1);
    await drewQuote('2027-02-10', 'd', 1);
    expect(bookOf(await pick())).toBe('e');
  });

  it('대상 책이 4권 이하로 전부 최근이면 가장 오래 안 나온 책', async () => {
    await threeBooks();
    await drewQuote('2027-01-10', 'b', 1);
    await drewQuote('2027-01-20', 'a', 1);
    await drewQuote('2027-01-30', 'c', 1);
    expect(bookOf(await pick())).toBe('b');
  });

  it('책 안에서는 안 본 문장 먼저, 다 봤으면 가장 오래전에 본 것부터', async () => {
    await threeBooks();
    await addQuote('a', 2, '2027-01-02T00:00:00Z');
    // b·c 는 최근에 나왔고 a 는 1번 문장만 나옴 → a 의 2번
    await drewQuote('2027-01-10', 'a', 1);
    await drewQuote('2027-01-20', 'b', 1);
    await drewQuote('2027-01-30', 'c', 1);
    expect(await pick()).toBe(q('a', 2));

    // a 의 2번까지 본 뒤 a 차례가 오면 → 더 오래전에 본 1번
    await drewQuote('2027-02-10', 'a', 2);
    await drewQuote('2027-02-20', 'b', 1);
    await drewQuote('2027-03-01', 'c', 1);
    expect(await pick('2027-03-20')).toBe(q('a', 1));
  });
});

describe('draw_daily_sentence — 내 문장 섞기', () => {
  const draw = () =>
    db.query<{
      sentence_id: string;
      text: string;
      book_title: string;
      cover_image: string | null;
      source: string;
      written_at: string | null;
    }>('SELECT * FROM public.draw_daily_sentence()');

  it('차례면 내 문장을 기록하고, 책 제목·표지는 내 서재 책에서', async () => {
    await threeBooks();
    await db.exec(`
      INSERT INTO public.books(user_id,isbn,title,cover_image) VALUES
        ('${me}','isbn-a','내 책 A','https://x/a.jpg'),
        ('${me}','isbn-b','내 책 B',NULL),
        ('${me}','isbn-c','내 책 C',NULL);
    `);
    await asUser(me);
    const { rows } = await draw();
    expect(rows).toHaveLength(1);
    expect(rows[0].source).toBe('mine');
    expect(rows[0].written_at).not.toBeNull();
    expect(rows[0].book_title).toMatch(/^내 책 /);

    // 다시 불러도 같은 문장(하루 한 줄)
    const again = await draw();
    expect(again.rows[0].sentence_id).toBe(rows[0].sentence_id);

    await asAdmin();
    const rec = await db.query<{ sentence_id: string | null; quote_id: string }>(
      'SELECT sentence_id, quote_id FROM public.sentence_draws'
    );
    expect(rec.rows).toEqual([
      { sentence_id: null, quote_id: rows[0].sentence_id },
    ]);
  });

  it('조건이 안 되면 평소 문장', async () => {
    await addQuote('a', 1);
    await asUser(me);
    const { rows } = await draw();
    expect(rows[0].source).toBe('daily');
    expect(rows[0].sentence_id).toBe(plain);
  });

  it('둘 다 채운 기록은 DB 가 받지 않는다', async () => {
    await threeBooks();
    await expect(
      db.exec(
        `INSERT INTO public.sentence_draws(user_id,draw_date,sentence_id,quote_id) VALUES ('${me}','2027-01-01','${plain}','${q('a', 1)}')`
      )
    ).rejects.toThrow();
  });

  it('내 문장을 삭제하면 기록(당근)은 남고 문장 칸만 빈다', async () => {
    await threeBooks();
    await drewQuote('2027-02-01', 'a', 1);
    await db.exec(`DELETE FROM public.book_quotes WHERE id='${q('a', 1)}'`);
    const rec = await db.query<{ n: number }>(
      `SELECT count(*)::int AS n FROM public.sentence_draws WHERE sentence_id IS NULL AND quote_id IS NULL`
    );
    expect(rec.rows[0].n).toBe(1);
  });

  it('pick_my_quote 는 사용자가 직접 부를 수 없다', async () => {
    await asUser(me);
    await expect(pick()).rejects.toThrow();
  });
});

import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, expect, it } from 'vitest';

const db = new PGlite();
const owner = '10000000-0000-0000-0000-000000000001';
const other = '10000000-0000-0000-0000-000000000002';
const wish = '20000000-0000-0000-0000-000000000001';
const duplicate = '20000000-0000-0000-0000-000000000002';
const reading = '20000000-0000-0000-0000-000000000003';
const completed = '20000000-0000-0000-0000-000000000004';
const foreignWish = '20000000-0000-0000-0000-000000000005';
const isbn = '9788936434267';

async function remove() {
  return db.transaction(async (tx) => {
    await tx.exec('SET LOCAL ROLE authenticated');
    const { rows } = await tx.query<{ ids: string[] | null }>(
      'SELECT public.remove_book_wishlist($1) AS ids',
      [isbn]
    );
    return rows[0].ids;
  });
}

const remaining = async () =>
  (await db.query<{ id: string }>('SELECT id FROM books ORDER BY id')).rows.map(
    ({ id }) => id
  );

beforeAll(async () => {
  await db.exec(`
    CREATE ROLE authenticated; CREATE ROLE anon;
    CREATE SCHEMA auth;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS $$
      SELECT nullif(current_setting('test.uid', true), '')::uuid
    $$;
    CREATE TABLE books (
      id uuid PRIMARY KEY, user_id uuid NOT NULL, isbn text NOT NULL, status text NOT NULL,
      start_date date, completed_date date, completed_year int, rating int,
      is_life_book boolean NOT NULL DEFAULT false, tags text[], one_line_review text, personal_memo text
    );
    CREATE TABLE book_memos (book_id uuid REFERENCES books ON DELETE CASCADE, memo text);
    CREATE TABLE book_comments (book_id uuid REFERENCES books ON DELETE CASCADE);
    CREATE TABLE book_record_likes (book_id uuid REFERENCES books ON DELETE CASCADE);
    CREATE TABLE activities (book_id uuid REFERENCES books ON DELETE CASCADE, activity_type text);
    CREATE TABLE reading_envelopes (actor_id uuid, source_book_id uuid REFERENCES books ON DELETE SET NULL);
    ALTER TABLE books ENABLE ROW LEVEL SECURITY;
    CREATE POLICY read_books ON books FOR SELECT USING (true);
    CREATE POLICY update_own_books ON books FOR UPDATE USING (user_id = auth.uid());
    CREATE POLICY delete_own_books ON books FOR DELETE USING (user_id = auth.uid());
    GRANT USAGE ON SCHEMA public, auth TO authenticated, anon;
    GRANT SELECT, UPDATE, DELETE ON books TO authenticated;
    GRANT SELECT ON book_memos, book_comments, book_record_likes, activities TO authenticated;
  `);
  await db.exec(
    readFileSync(
      new URL(
        '../../../../../../../../supabase/migrations/20261210225000_remove_book_wishlist.sql',
        import.meta.url
      ),
      'utf8'
    )
  );
});

afterAll(() => db.close());

beforeEach(async () => {
  await db.exec(`
    TRUNCATE books CASCADE;
    SELECT set_config('test.uid', '${owner}', false);
    INSERT INTO books(id,user_id,isbn,status) VALUES
      ('${wish}', '${owner}', '${isbn}', 'want_to_read'),
      ('${duplicate}', '${owner}', '${isbn}', 'want_to_read'),
      ('${reading}', '${owner}', '${isbn}', 'reading'),
      ('${completed}', '${owner}', '${isbn}', 'completed'),
      ('${foreignWish}', '${other}', '${isbn}', 'want_to_read');
    INSERT INTO activities VALUES ('${wish}', 'book_added');
  `);
});

it('중복 북마크만 해제하고 읽는 중, 완독, 다른 사용자의 책은 보존한다', async () => {
  expect(await remove()).toEqual([wish, duplicate]);
  expect(await remaining()).toEqual([reading, completed, foreignWish]);
  expect(await remove()).toEqual([]);
});

it.each([
  ['댓글', `INSERT INTO book_comments VALUES ('${duplicate}')`],
  ['좋아요', `INSERT INTO book_record_likes VALUES ('${duplicate}')`],
  ['메모', `INSERT INTO book_memos VALUES ('${duplicate}', '메모')`],
  [
    '완독 활동',
    `INSERT INTO activities VALUES ('${duplicate}', 'book_completed')`,
  ],
  [
    '보낸 책 메시지',
    `INSERT INTO reading_envelopes VALUES ('${owner}', '${duplicate}')`,
  ],
  [
    '인생책 표시',
    `UPDATE books SET is_life_book = true WHERE id = '${duplicate}'`,
  ],
])(
  '%s가 있는 항목이 하나라도 있으면 모든 북마크를 남긴다',
  async (_label, sql) => {
    await db.exec(sql);
    expect(await remove()).toBeNull();
    expect(await remaining()).toEqual([
      wish,
      duplicate,
      reading,
      completed,
      foreignWish,
    ]);
  }
);

it('비로그인 역할에는 실행 권한이 없다', async () => {
  await expect(
    db.transaction(async (tx) => {
      await tx.exec('SET LOCAL ROLE anon');
      await tx.query('SELECT public.remove_book_wishlist($1)', [isbn]);
    })
  ).rejects.toThrow(/permission denied/);
});

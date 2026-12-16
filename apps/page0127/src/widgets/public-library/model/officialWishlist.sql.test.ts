import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, expect, it } from 'vitest';

const db = new PGlite();

const readPublicShelf = () =>
  db.transaction(async (tx) => {
    await tx.exec('SET LOCAL ROLE anon');
    const { rows } = await tx.query<{
      recommendations: Record<string, unknown>[];
    }>(
      'SELECT public.get_official_wishlist_recommendations() AS recommendations'
    );
    return rows[0].recommendations;
  });

beforeAll(async () => {
  await db.exec(`
    CREATE ROLE anon; CREATE ROLE authenticated;
    CREATE TABLE profiles (id text PRIMARY KEY, username text UNIQUE);
    CREATE TABLE books (
      id text PRIMARY KEY, user_id text REFERENCES profiles, isbn text,
      status text, is_public boolean, personal_memo text,
      created_at timestamptz DEFAULT now()
    );
    CREATE TABLE global_books (
      id text PRIMARY KEY, isbn text UNIQUE, title text, author text, category text,
      cover_image text, spine_image text, provider_item_id text, source text,
      width_mm numeric, height_mm numeric, thickness_mm numeric, review_status text
    );
    GRANT USAGE ON SCHEMA public TO anon, authenticated;
    INSERT INTO profiles VALUES ('official', 'page0127'), ('other', 'another-reader');
    INSERT INTO global_books (id, isbn, title, source, review_status) VALUES
      ('old', 'old', '기존 위시리스트', 'yes24', 'approved'),
      ('first', 'first', '먼저 저장한 새 책', 'yes24', 'approved'),
      ('second', 'second', '나중에 저장한 새 책', NULL, 'approved'),
      ('private', 'private', '비공개 책', 'yes24', 'approved'),
      ('manual', 'manual', '직접 등록한 책', 'manual', 'approved'),
      ('pending', 'pending', '미승인 책', 'yes24', 'pending'),
      ('other', 'other', '일반 회원이 저장한 책', 'yes24', 'approved');
    INSERT INTO books (id, user_id, isbn, status, is_public) VALUES
      ('previous', 'official', 'old', 'want_to_read', true);
  `);
  await db.exec(
    readFileSync(
      new URL(
        '../../../../../../supabase/migrations/20261216123500_official_wishlist_recommendations.sql',
        import.meta.url
      ),
      'utf8'
    )
  );
});

afterAll(() => db.close());

it('공식 계정이 새로 저장한 공개 서점 책만 공개하고 해제하면 제거한다', async () => {
  expect(await readPublicShelf()).toEqual([]);
  await db.exec(`
    INSERT INTO books
      (id, user_id, isbn, status, is_public, personal_memo, created_at, official_wishlist_recommendation)
    VALUES
      ('second', 'official', 'second', 'want_to_read', true, '나만의 메모', '2026-12-16 12:02Z', false),
      ('first', 'official', 'first', 'want_to_read', true, '추천자 실명', '2026-12-16 12:00Z', false),
      ('duplicate', 'official', 'first', 'want_to_read', true, null, '2026-12-16 12:04Z', false),
      ('private', 'official', 'private', 'want_to_read', false, null, now(), true),
      ('manual', 'official', 'manual', 'want_to_read', true, null, now(), true),
      ('pending', 'official', 'pending', 'want_to_read', true, null, now(), true),
      ('other', 'other', 'other', 'want_to_read', true, null, now(), true);
    UPDATE books SET official_wishlist_recommendation = true WHERE id = 'previous';
  `);
  const saved = await readPublicShelf();
  expect(saved.map(({ id }) => id)).toEqual(['first', 'second']);
  expect(Object.keys(saved[0]).sort()).toEqual([
    'author',
    'category',
    'cover_image',
    'height_mm',
    'id',
    'provider_item_id',
    'source',
    'spine_image',
    'thickness_mm',
    'title',
    'width_mm',
  ]);

  await db.exec(`
    DELETE FROM books WHERE isbn = 'first';
    UPDATE books SET status = 'reading' WHERE id = 'second';
  `);
  expect(await readPublicShelf()).toEqual([]);
});

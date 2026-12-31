import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

/**
 * 합성 DB에서 기존 분류 백필과 새 분류를 허용하는 실제 마이그레이션을 순서대로 적용한다.
 */
const db = new PGlite();
const BOOK = '2685df6a-7c49-4fb2-8bb0-2837665827ac';

const read = (file: string) =>
  readFileSync(
    new URL(`../../../../../../supabase/migrations/${file}`, import.meta.url),
    'utf8'
  );

beforeAll(async () => {
  await db.exec(`
    CREATE ROLE authenticated; CREATE ROLE anon;
    CREATE TABLE public.global_books(id uuid PRIMARY KEY);
    INSERT INTO public.global_books VALUES ('${BOOK}');
    CREATE FUNCTION update_updated_at_column() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN NEW.updated_at = now(); RETURN NEW; END $$;
    CREATE SCHEMA storage;
    CREATE TABLE storage.buckets(id text PRIMARY KEY, name text, public boolean,
      file_size_limit bigint, allowed_mime_types text[]);
    CREATE TABLE storage.objects(id uuid, bucket_id text);
  `);
  await db.exec(read('20261123000000_stories.sql'));
  await db.exec(read('20261124000600_stories_optional_book.sql'));
  await db.exec(read('20261127004000_story_cover_and_kind.sql'));
  // 운영과 같은 모양: 대온실(시드)은 책 + 독후감 아님, 나머지는 아래처럼
  await db.exec(`
    UPDATE public.stories SET is_review = false WHERE slug = 'daeonsil-repair-report';
    INSERT INTO public.stories (slug, book_id, book_title, title) VALUES
      ('honmono', '${BOOK}', '혼모노', '혼모노 후기'),
      ('little-prince-online-typing', '${BOOK}', '어린 왕자', '필사 제작기');
    UPDATE public.stories SET is_review = false WHERE slug = 'little-prince-online-typing';
    INSERT INTO public.stories (slug, book_id, title) VALUES
      ('korea-reading-stats', NULL, '독서량 통계');
  `);
  await db.exec(read('20261207050000_story_kind.sql'));
  await db.exec(read('20261231161000_story_exhibition_kind.sql'));
});

afterAll(async () => {
  await db.close();
});

describe('stories.kind', () => {
  it('기존 글: 책 후기·독서 정보(책 있음/없음)·만든 이야기로 채운다', async () => {
    const { rows } = await db.query<{ slug: string; kind: string }>(
      `SELECT slug, kind FROM public.stories ORDER BY slug`
    );
    expect(rows).toEqual([
      { slug: 'daeonsil-repair-report', kind: 'info' },
      { slug: 'honmono', kind: 'review' },
      { slug: 'korea-reading-stats', kind: 'info' },
      { slug: 'little-prince-online-typing', kind: 'making' },
    ]);
  });

  it('책 없이 공개한 전시 글은 분류만 바꿔도 본문·이미지·공개일을 유지한다', async () => {
    await db.query(`
      INSERT INTO public.stories (slug, title, kind, body, cover_image, is_review, is_published, published_at)
      VALUES ('test-exhibition', '전시 글', 'info', '글 본문',
        '{"src":"/images/test.webp","width":300,"height":400,"alt":"전시"}', false, true, '2026-12-23T15:00:00Z')
    `);
    const readStory = () =>
      db.query(`
        SELECT slug, body, cover_image, is_published, published_at, book_id
        FROM public.stories WHERE slug = 'test-exhibition'
      `);
    const { rows: before } = await readStory();
    const { rows } = await db.query(`
      UPDATE public.stories SET kind = 'exhibition', is_review = false
      WHERE slug = 'test-exhibition' AND kind = 'info'
      RETURNING kind
    `);
    expect(rows).toEqual([{ kind: 'exhibition' }]);
    expect((await readStory()).rows).toEqual(before);
  });

  it('정의되지 않은 분류는 받지 않는다', async () => {
    await expect(
      db.query(
        `UPDATE public.stories SET kind = 'essay' WHERE slug = 'honmono'`
      )
    ).rejects.toThrow();
  });

  it('책 후기는 책이 있어야 한다', async () => {
    await expect(
      db.query(
        `UPDATE public.stories SET kind = 'review' WHERE slug = 'korea-reading-stats'`
      )
    ).rejects.toThrow();
  });
});

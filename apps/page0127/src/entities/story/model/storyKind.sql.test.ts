import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

/**
 * 글 종류 3가지(20261207050000_story_kind.sql)를 실제 SQL 로 확인한다.
 * 운영 글 6편이 마이그레이션 직후 맞는 꼬리표로 채워지는지가 가장 중요하다.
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
});

afterAll(async () => {
  await db.close();
});

describe('stories.kind — 글 종류 3가지', () => {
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

  it('세 가지 말고는 받지 않는다', async () => {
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

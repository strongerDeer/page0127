import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

const db = new PGlite();
const isbn = '9788937460050';
const book = '00000000-0000-0000-0000-000000000001';
const me = '11111111-1111-1111-1111-111111111111';
const you = '22222222-2222-2222-2222-222222222222';
const image = '{"src":"/map.webp","width":100,"height":100}';
const migration = (file: string) =>
  readFileSync(
    new URL(
      `../../../../../../supabase/migrations/${file}.sql`,
      import.meta.url
    ),
    'utf8'
  );

beforeAll(async () => {
  await db.exec(`
 CREATE ROLE authenticated; CREATE ROLE anon; CREATE ROLE service_role BYPASSRLS;
 CREATE SCHEMA auth;
 CREATE TABLE auth.users(id uuid PRIMARY KEY);
 INSERT INTO auth.users VALUES ('${me}'),('${you}');
 CREATE TABLE public.global_books(id uuid PRIMARY KEY,isbn text UNIQUE,source text,review_status text);
 INSERT INTO public.global_books VALUES ('${book}','${isbn}','yes24','approved');
 CREATE TABLE public.stories(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), book_id uuid, slug text,
  is_published boolean, published_at timestamptz DEFAULT now(),map_image jsonb,map_cards jsonb DEFAULT '[]');
 CREATE TABLE public.notifications(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),user_id uuid,
   actor_id uuid,type text,target_type text,target_id uuid,message text,is_read boolean DEFAULT false);
 GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO service_role;
 `);
  await db.exec(migration('20261215000000_story_map_requests'));
  await db.exec(migration('20261215010000_story_map_notifications'));
});
beforeEach(async () => {
  await db.exec(`RESET ROLE; TRUNCATE public.story_map_requests, public.story_map_productions, public.notifications, public.stories; SET ROLE service_role;
 INSERT INTO public.story_map_requests(user_id,isbn,title,author,publisher) VALUES
 ('${me}','${isbn}','동물농장','조지 오웰','민음사'),
 ('${you}','9788937460449','다른 책','저자','출판사');`);
});
afterAll(async () => {
  await db.close();
});
const status = async () =>
  (
    await db.query(
      `SELECT status,slug FROM story_map_request_status WHERE user_id='${me}'`
    )
  ).rows;
const notices = async () =>
  (await db.query('SELECT type,user_id,actor_id,target_id FROM notifications'))
    .rows;
const publish = () =>
  db.exec(
    `INSERT INTO stories(book_id,slug,is_published,map_image) VALUES ('${book}','farm',true,'${image}')`
  );

describe('신청한 인물관계도 공개', () => {
  it('제작 상태와 카드형 공개를 구분하고 신청자에게만 한 번 알린다', async () => {
    expect(await status()).toEqual([{ status: 'requested', slug: null }]);
    await db.exec(`INSERT INTO story_map_productions VALUES ('${isbn}');
    INSERT INTO stories(book_id,slug,is_published,map_cards) VALUES ('${book}','farm',false,'[${image}]');`);
    expect(await status()).toEqual([{ status: 'making', slug: null }]);
    expect(await notices()).toEqual([]);
    await db.exec('UPDATE stories SET is_published=true');
    expect(await status()).toEqual([{ status: 'ready', slug: 'farm' }]);
    expect(await notices()).toEqual([
      { type: 'story_map_ready', user_id: me, actor_id: me, target_id: book },
    ]);
    await db.exec("UPDATE stories SET is_published=false, slug='new-slug'");
    expect(await status()).toEqual([{ status: 'requested', slug: null }]);
    await db.exec('UPDATE stories SET is_published=true');
    expect(await status()).toEqual([{ status: 'ready', slug: 'new-slug' }]);
    expect(await notices()).toHaveLength(1);
    await db.exec(
      `DELETE FROM notifications; UPDATE stories SET map_image='${image}'`
    );
    expect(await notices()).toEqual([]);
  });
  it('관계도가 없는 공개 글과 잘못된 그림은 건너뛰고, 전체 그림을 추가하면 알린다', async () => {
    await db.exec(`INSERT INTO stories(book_id,slug,is_published) VALUES ('${book}','farm',true);
   UPDATE stories SET map_cards='[{"src":"bad"}]';`);
    expect(await notices()).toEqual([]);
    await db.exec(`UPDATE stories SET map_image='${image}'`);
    expect(await notices()).toHaveLength(1);
    await expect(
      db.query(`INSERT INTO story_map_requests(user_id,isbn,title,author,publisher)
    VALUES ('${you}','${isbn}','동물농장','조지 오웰','민음사')`)
    ).rejects.toThrow(/map_already_published/);
  });
  it('한 번 가져간 푸시는 다시 보내지 않고 다른 판본은 제외한다', async () => {
    await db.exec(`INSERT INTO story_map_requests(user_id,isbn,title,author,publisher)
    VALUES ('${you}','${isbn}','동물농장','조지 오웰','민음사')`);
    await publish();
    expect(
      (await db.query(`SELECT * FROM claim_story_map_pushes('${book}')`)).rows
    ).toHaveLength(2);
    expect(
      (await db.query('SELECT * FROM claim_story_map_pushes()')).rows
    ).toHaveLength(0);
    expect(await notices()).toHaveLength(2);
  });
  it('비공개로 돌아간 글은 푸시하지 않고 신청 상태와 발송 대기는 서버만 조회한다', async () => {
    await publish();
    await db.exec('UPDATE stories SET is_published=false');
    expect(
      (await db.query('SELECT * FROM claim_story_map_pushes()')).rows
    ).toHaveLength(0);
    await db.exec('SET ROLE authenticated');
    await expect(
      db.query('SELECT * FROM story_map_request_status')
    ).rejects.toMatchObject({ code: '42501' });
    await expect(
      db.query('SELECT * FROM claim_story_map_pushes()')
    ).rejects.toMatchObject({ code: '42501' });
  });
});

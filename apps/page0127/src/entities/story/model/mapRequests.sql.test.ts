import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const db = new PGlite();
const me = '11111111-1111-1111-1111-111111111111';
const other = '22222222-2222-2222-2222-222222222222';

beforeAll(async () => {
  await db.exec(`
    CREATE ROLE authenticated;
    CREATE ROLE anon;
    CREATE ROLE service_role BYPASSRLS;
    CREATE SCHEMA auth;
    CREATE TABLE auth.users (id uuid PRIMARY KEY);
    INSERT INTO auth.users VALUES ('${me}'), ('${other}');
  `);
  await db.exec(
    readFileSync(
      new URL(
        '../../../../../../supabase/migrations/20261215000000_story_map_requests.sql',
        import.meta.url
      ),
      'utf8'
    )
  );
});
afterAll(async () => {
  await db.close();
});

const request = (id: string, isbn = '9788937460050') =>
  db.query(
    "INSERT INTO public.story_map_requests(user_id,isbn,title,author,publisher) VALUES ($1,$2,'동물농장','조지 오웰','민음사')",
    [id, isbn]
  );

describe('인물관계도 신청', () => {
  it('로그인 여부와 무관하게 브라우저에서 직접 저장하거나 내역과 집계를 읽을 수 없다', async () => {
    for (const role of ['anon', 'authenticated']) {
      await db.exec(`SET ROLE ${role}`);
      await expect(request(me)).rejects.toMatchObject({ code: '42501' });
      await expect(
        db.query('SELECT * FROM story_map_requests')
      ).rejects.toMatchObject({ code: '42501' });
      await expect(
        db.query('SELECT * FROM story_map_request_counts')
      ).rejects.toMatchObject({ code: '42501' });
    }
  });
  it('서버에서 확인한 회원과 ISBN으로 중복을 막고 다른 판본은 구분한다', async () => {
    await db.exec('SET ROLE service_role');
    await expect(request(me, 'invalid')).rejects.toMatchObject({
      code: '23514',
    });
    await request(me);
    await expect(request(me)).rejects.toMatchObject({ code: '23505' });
    await request(other);
    await request(other, '9788937460449');
    const { rows } = await db.query(
      'SELECT requests::int AS total FROM story_map_request_counts ORDER BY requests DESC'
    );
    expect(rows).toEqual([{ total: 2 }, { total: 1 }]);
  });
});

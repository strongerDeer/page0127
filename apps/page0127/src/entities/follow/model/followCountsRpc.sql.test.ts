import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

/**
 * get_follow_counts (20261207000000) — user_follow_stats 뷰(auth.users 노출) 대체.
 * follows 는 본인 행만 보이는 RLS 라도 숫자는 남의 것까지 세야 하고,
 * 체험 계정이 한 팔로우는 팔로워 수에서 빠져야 한다.
 */
const db = new PGlite();
const me = '00000000-0000-0000-0000-000000000001';
const friend = '00000000-0000-0000-0000-000000000002';
const demo = '00000000-0000-0000-0000-000000000003';
const nobody = '00000000-0000-0000-0000-000000000009';

const migration = (name: string) =>
  readFileSync(
    fileURLToPath(
      new URL(`../../../../../../supabase/migrations/${name}`, import.meta.url)
    ),
    'utf8'
  );

type Row = {
  user_id: string;
  followers_count: number;
  following_count: number;
};

const counts = async (as: 'anon' | 'authenticated', ids: string[]) => {
  await db.exec(`SET ROLE ${as}`);
  try {
    const { rows } = await db.query<Row>(
      'SELECT user_id, followers_count::int, following_count::int FROM public.get_follow_counts($1::uuid[]) ORDER BY 1',
      [ids]
    );
    return rows;
  } finally {
    await db.exec('RESET ROLE');
  }
};

beforeAll(async () => {
  await db.exec(`CREATE ROLE authenticated; CREATE ROLE anon; CREATE ROLE service_role;
    CREATE SCHEMA auth;
    CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE AS
      $$ SELECT nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    CREATE TABLE public.profiles(id uuid primary key, is_demo boolean default false);
    CREATE TABLE public.follows(follower_id uuid, following_id uuid);
    GRANT SELECT ON public.follows TO authenticated, anon;
    ALTER TABLE public.follows ENABLE ROW LEVEL SECURITY;
    CREATE FUNCTION public.demo_user_ids() RETURNS setof uuid LANGUAGE sql STABLE
      SECURITY DEFINER SET search_path = '' AS
      $$ SELECT p.id FROM public.profiles p WHERE p.is_demo $$;
    GRANT EXECUTE ON FUNCTION public.demo_user_ids() TO anon, authenticated;
  `);
  await db.exec(migration('20261123000100_follows_owner_only.sql'));
  await db.exec(migration('20261207000000_follow_counts_rpc.sql'));
  await db.exec(`
    INSERT INTO public.profiles VALUES ('${me}', false), ('${friend}', false), ('${demo}', true);
    INSERT INTO public.follows VALUES
      ('${friend}', '${me}'),
      ('${demo}', '${me}'),
      ('${me}', '${friend}');
  `);
}, 30_000);

afterAll(async () => {
  await db.close();
});

describe('get_follow_counts', () => {
  it('비로그인도 남의 숫자를 RLS 와 상관없이 센다 (체험 계정 팔로우는 팔로워에서 제외)', async () => {
    expect(await counts('anon', [me, friend])).toEqual([
      { user_id: me, followers_count: 1, following_count: 1 },
      { user_id: friend, followers_count: 1, following_count: 1 },
    ]);
  });

  it('체험 계정 자신의 팔로잉 수는 그대로 센다', async () => {
    expect(await counts('authenticated', [demo])).toEqual([
      { user_id: demo, followers_count: 0, following_count: 1 },
    ]);
  });

  it('없는 id 도 0 으로 돌려준다 — 가입 여부가 새지 않는다', async () => {
    expect(await counts('anon', [nobody])).toEqual([
      { user_id: nobody, followers_count: 0, following_count: 0 },
    ]);
  });

  it('같은 id 는 한 번만, 500명 넘게는 거절한다', async () => {
    expect(await counts('anon', [me, me])).toHaveLength(1);
    const many = Array.from(
      { length: 501 },
      (_, i) => `00000000-0000-0000-0000-${String(i).padStart(12, '0')}`
    );
    await expect(counts('anon', many)).rejects.toThrow(/max 500/);
  });
});

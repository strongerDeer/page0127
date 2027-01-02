import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const db = new PGlite();
const owner = '10000000-0000-0000-0000-000000000001';
const existing = '10000000-0000-0000-0000-000000000002';
const applicant = '10000000-0000-0000-0000-000000000003';
const stranger = '10000000-0000-0000-0000-000000000004';

const migration = readFileSync(
  new URL('../../../../../../supabase/migrations/20270103000000_private_library_follow_requests.sql', import.meta.url),
  'utf8'
);

const runAs = async <T>(user: string | null, task: () => Promise<T>) => {
  await db.exec(`set role ${user ? 'authenticated' : 'anon'}`);
  await db.query("select set_config('test.uid', $1, false)", [user ?? '']);
  try {
    return await task();
  } finally {
    await db.exec('reset role');
  }
};
const titles = async () => (
  await db.query<{ title: string }>('select title from books order by title')
).rows.map(({ title }) => title);
const isAllowed = async () => (
  await db.query<{ value: boolean }>('select can_view_library($1) value', [owner])
).rows[0].value;
const changePrivacy = async (value: boolean) => {
  await db.exec('set role service_role');
  try {
    await db.query('select set_library_private($1, $2)', [owner, value]);
  } finally {
    await db.exec('reset role');
  }
};

beforeAll(async () => {
  await db.exec(`
    create role anon;
    create role authenticated;
    create role service_role;
    create schema auth;
    create schema storage;
    create table storage.buckets (id text primary key, public boolean not null);
    insert into storage.buckets values ('room-snapshots', true), ('other', true);
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('test.uid', true), '')::uuid
    $$;
    grant usage on schema auth to anon, authenticated;
    create function public.block_demo_writes() returns trigger language plpgsql as $$
    begin
      if current_setting('test.demo', true) = '1' then
        raise exception 'demo_read_only' using errcode = '42501';
      end if;
      return null;
    end;
    $$;

    create table profiles (id uuid primary key, username text, is_demo boolean not null default false, reading_goal jsonb);
    create table follows (follower_id uuid, following_id uuid, created_at timestamptz default now(),
      primary key (follower_id, following_id));
    create table books (user_id uuid, is_public boolean, title text);
    create table activities (user_id uuid);
    create table reading_goals (user_id uuid, year integer, target integer,
      updated_at timestamptz default now(), primary key (user_id, year));
    create table library_guestbook_entries (room_owner_id uuid);
    create table taste_test_results (id int, user_id uuid, is_public boolean, type_slug text,
      created_at timestamptz default now(), answers jsonb);
    alter table books enable row level security;
    alter table follows enable row level security;
    alter table activities enable row level security;
    alter table reading_goals enable row level security;
    alter table library_guestbook_entries enable row level security;
    alter table taste_test_results enable row level security;
    create policy books_select on books for select using (is_public or auth.uid() = user_id);
    create policy activities_select on activities for select using (true);
    create policy "Anyone can read reading goals" on reading_goals for select using (true);
    create policy guestbook_select on library_guestbook_entries for select using (true);
    create policy follow_select on follows for select using (auth.uid() in (follower_id, following_id));
    create policy follow_insert on follows for insert with check (auth.uid() = follower_id);
    create policy follow_delete on follows for delete using (auth.uid() = follower_id);
    create policy test_owner on taste_test_results for select to authenticated using (auth.uid() = user_id);
    grant select (id, username, reading_goal) on profiles to anon, authenticated;
    grant update on profiles to authenticated;
    grant select on books, activities, reading_goals, library_guestbook_entries to anon, authenticated;
    grant select, insert, delete on follows to authenticated;
    grant select on taste_test_results to authenticated;
    create function get_public_taste_history(uuid)
      returns table (id uuid, personality_type text, created_at timestamptz, analyzed_books_count integer,
      liked_topics text[], evidence jsonb, headline text) language sql stable as $$
        select $1, 'type', now(), 1, '{}'::text[], '[]'::jsonb, 'headline'
      $$;
    create function get_public_badge_activity(uuid) returns jsonb language sql stable as $$
      select '{"badge":1,"firstBingoOn":"2027-01-01","bingoMilestones":[{"size":3}]}'::jsonb
    $$;
    create function get_follow_counts(uuid[])
      returns table (user_id uuid, followers_count bigint, following_count bigint)
      language sql stable as $$select id, 3::bigint, 2::bigint from unnest($1) id$$;
    create function get_public_taste_test_badge(uuid)
      returns table (type_slug text) language sql stable as $$select 'type'::text$$;

    insert into profiles (id, username, reading_goal) values
      ('${owner}', 'fixture-owner', '{"year":2027,"target":40}'),
      ('${existing}', 'fixture-existing', null),
      ('${applicant}', 'fixture-applicant', null),
      ('${stranger}', 'fixture-stranger', null);
    insert into follows (follower_id, following_id) values ('${existing}', '${owner}');
    insert into books values ('${owner}', true, 'public book'), ('${owner}', false, 'owner only');
    insert into activities values ('${owner}');
    insert into library_guestbook_entries values ('${owner}');
    insert into taste_test_results (id,user_id,is_public,type_slug,answers)
      values (1, '${owner}', true, 'type', '{"private":true}'), (2, '${owner}', false, 'hidden', '{}');
  `);
  await db.exec(migration);
});

afterAll(async () => db.close());

describe('library access', () => {
  it('keeps public shelves open and locks existing records without removing followers', async () => {
    await runAs(null, async () => {
      expect(await titles()).toEqual(['public book']);
      expect(await isAllowed()).toBe(true);
    });
    await runAs(owner, async () => {
      await expect(db.query('select set_library_private($1, true)', [owner])).rejects.toThrow();
    });
    await changePrivacy(true);
    await runAs(owner, async () => {
      expect(await titles()).toEqual(['owner only', 'public book']);
    });
    await runAs(existing, async () => {
      expect(await isAllowed()).toBe(true);
      expect(await titles()).toEqual(['public book']);
      expect((await db.query('select answers from taste_test_results')).rows).toEqual([]);
    });
  });

  it('suppresses anonymous and unapproved access to direct reads, counts and public badge functions', async () => {
    for (const viewer of [null, stranger]) {
      await runAs(viewer, async () => {
        expect(await isAllowed()).toBe(false);
        expect(await titles()).toEqual([]);
        expect((await db.query('select * from activities')).rows).toEqual([]);
        expect((await db.query('select * from library_guestbook_entries')).rows).toEqual([]);
        expect((await db.query('select * from reading_goals')).rows).toEqual([]);
        expect((await db.query('select * from get_public_taste_history($1)', [owner])).rows).toEqual([]);
        expect((await db.query('select get_public_badge_activity($1) as badge', [owner])).rows).toEqual([{ badge: null }]);
        expect((await db.query('select * from get_public_taste_test_badge($1)', [owner])).rows).toEqual([]);
        expect((await db.query('select followers_count::int as followers from get_follow_counts(array[$1]::uuid[])', [owner])).rows).toEqual([{ followers: 0 }]);
        expect((await db.query('select reading_goal from profiles where id = $1', [owner])).rows).toEqual([{ reading_goal: null }]);
      });
    }
  });

  it('supports cancel, reject, approve and immediate removal on a new request', async () => {
    await runAs(applicant, async () => {
      await expect(db.query('insert into follows values ($1, $2)', [applicant, owner])).rejects.toThrow();
      expect((await db.query('select request_library_follow($1) as result', [owner])).rows).toEqual([{ result: 'requested' }]);
      expect(await isAllowed()).toBe(false);
      await db.query('select cancel_library_follow($1)', [owner]);
      expect((await db.query('select * from library_follow_requests')).rows).toEqual([]);
      await db.query('select request_library_follow($1)', [owner]);
    });
    await runAs(stranger, async () => {
      expect((await db.query('select * from library_follow_requests')).rows).toEqual([]);
      expect((await db.query('select resolve_library_follow($1, true) as valid', [applicant])).rows).toEqual([{ valid: false }]);
    });
    await runAs(owner, async () => {
      expect((await db.query('select resolve_library_follow($1, false) as valid', [applicant])).rows).toEqual([{ valid: true }]);
    });
    await runAs(applicant, async () => {
      expect(await isAllowed()).toBe(false);
      await db.query('select request_library_follow($1)', [owner]);
    });
    await runAs(owner, async () => {
      expect((await db.query('select resolve_library_follow($1, true) as valid', [applicant])).rows).toEqual([{ valid: true }]);
    });
    await runAs(applicant, async () => {
      expect(await isAllowed()).toBe(true);
      expect(await titles()).toEqual(['public book']);
      expect((await db.query('select * from get_public_taste_test_badge($1)', [owner])).rows).toEqual([{ type_slug: 'type' }]);
    });
    await runAs(owner, async () => {
      await db.query('delete from follows where follower_id = $1 and following_id = $2', [applicant, owner]);
    });
    await runAs(applicant, async () => {
      expect(await isAllowed()).toBe(false);
      expect(await titles()).toEqual([]);
    });
  });

  it('keeps goals intact, clears outstanding requests on reopening, and restricts the old snapshot bucket', async () => {
    await runAs(applicant, () => db.query('select request_library_follow($1)', [owner]));
    await runAs(owner, async () => {
      expect((await db.query('select get_private_library_goal($1) as goal', [owner])).rows).toEqual([{ goal: { year: 2027, target: 40 } }]);
      await db.query("update profiles set reading_goal = '{\"year\":2027,\"target\":41}' where id = $1", [owner]);
    });
    await changePrivacy(false);
    await runAs(owner, async () =>
      expect((await db.query('select * from library_follow_requests')).rows).toEqual([])
    );
    await runAs(null, async () => {
      expect(await titles()).toEqual(['public book']);
      expect((await db.query('select reading_goal from profiles where id = $1', [owner])).rows).toEqual([{ reading_goal: { year: 2027, target: 41 } }]);
    });
    expect((await db.query('select public from storage.buckets order by id')).rows).toEqual([{ public: true }, { public: false }]);
  });
});

describe('opt-in progress on top of the library access policy', () => {
  let year: number;
  const progress = async () => (
    await db.query<{ value: unknown }>('select get_library_progress($1) as value', [owner])
  ).rows[0].value;
  const toggle = (kind: string, enabled: boolean) => db.query(
    'select set_my_library_progress_visibility($1, $2) as ok', [kind, enabled]
  );

  beforeAll(async () => {
    await db.exec(`
      alter table books add column id bigint generated always as identity,
        add column isbn text, add column status text default 'completed',
        add column completed_date date, add column completed_year int;
      create table reading_bingo_games (user_id uuid, edition int, game jsonb);
    `);
    const scoring = readFileSync(
      new URL('../../../../../../supabase/migrations/20261217061000_reading_bingo_size_goals.sql', import.meta.url),
      'utf8'
    ).split('create or replace function public.reading_bingo_stamp()')[0];
    await db.exec(scoring);
    year = (await db.query<{ year: number }>(
      "select extract(year from now() at time zone 'Asia/Seoul')::int as year"
    )).rows[0].year;
    await db.query("update profiles set reading_goal = jsonb_build_object('year', $2::int, 'target', 5) where id = $1", [owner, year]);
    await db.query("insert into reading_goals (user_id, year, target) values ($1, $2, 5), ($1, $2 - 1, 11) on conflict (user_id, year) do update set target = excluded.target", [owner, year]);
    await db.query("update books set completed_year = $2, isbn = title where user_id = $1", [owner, year]);
    await db.query("insert into books (user_id, is_public, title, isbn, completed_year) values ($1, true, 'second reading', 'public book', $2)", [owner, year]);
    const board = Array.from({ length: 9 }, (_, i) => ({
      title: i === 1 ? 'private fixture title' : 'fixture book',
      cover_image: 'private-cover-path',
      read: i < 3,
    }));
    await db.query('insert into reading_bingo_games values ($1, 2027, $2)', [owner, JSON.stringify({
      mode: 'challenge', size: 3, challenge: board,
      missions: { challenge: { startedOn: year + '-01-01' } },
      auto: { queues: { challenge: [] } },
    })]);
    await db.exec(readFileSync(
      new URL('../../../../../../supabase/migrations/20270103001000_library_progress_visibility.sql', import.meta.url),
      'utf8'
    ));
  });

  it('defaults both off, protects targets and independently returns only each selected summary', async () => {
    await runAs(null, async () => {
      expect(await progress()).toBeNull();
      await expect(db.query('select reading_goal from profiles')).rejects.toThrow();
      await expect(db.query('select * from reading_goals')).rejects.toThrow();
      await expect(toggle('goal', true)).rejects.toThrow();
    });
    await runAs(owner, async () => {
      expect((await db.query('select get_my_library_progress_visibility() as opt')).rows).toEqual([
        { opt: { goal: false, bingo: false } },
      ]);
      expect((await db.query('select get_private_library_goal($1) as goal', [owner])).rows).toEqual([
        { goal: { year, target: 5 } },
      ]);
      expect((await db.query('select year from reading_goals where user_id = $1', [owner])).rows.length).toBeGreaterThan(1);
      expect((await toggle('goal', true)).rows).toEqual([{ ok: true }]);
    });
    await runAs(null, async () => expect(await progress()).toEqual({ goalPercent: 20 }));
    await runAs(stranger, async () => {
      expect((await db.query('select year from reading_goals where user_id = $1', [owner])).rows).toEqual([]);
      expect((await db.query('select get_private_library_goal($1) as goal', [owner])).rows).toEqual([{ goal: null }]);
      expect((await db.query('select get_public_badge_activity($1) as badge', [owner])).rows).toEqual([{ badge: { badge: 1 } }]);
      await toggle('bingo', true); // A request from another member changes their own setting.
      expect(await progress()).toEqual({ goalPercent: 20 });
    });
    await runAs(owner, async () => {
      await toggle('bingo', true);
      await toggle('goal', false);
    });
    await runAs(null, async () => expect(await progress()).toEqual({ bingo: { size: 3, lines: 1 } }));
  });

  it('checks approved followers on each lookup and keeps the raw goal owner-only', async () => {
    await runAs(owner, () => toggle('goal', true));
    await changePrivacy(true);
    for (const viewer of [null, applicant, stranger]) {
      await runAs(viewer, async () => expect(await progress()).toBeNull());
    }
    await runAs(existing, async () => {
      expect(await progress()).toEqual({ goalPercent: 20, bingo: { size: 3, lines: 1 } });
      expect((await db.query('select get_private_library_goal($1) as goal', [owner])).rows).toEqual([{ goal: null }]);
    });
    await runAs(owner, () => db.query('delete from follows where follower_id = $1 and following_id = $2', [existing, owner]));
    await runAs(existing, async () => expect(await progress()).toBeNull());
    await runAs(owner, async () => {
      await toggle('goal', false);
      await toggle('bingo', false);
    });
    await changePrivacy(false);
    await runAs(null, async () => expect(await progress()).toBeNull());
  });
});

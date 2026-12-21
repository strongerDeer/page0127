import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, expect, it } from 'vitest';

const db = new PGlite();
const migrate = (file: string) =>
  db.exec(
    readFileSync(
      new URL(
        `../../../../../../supabase/migrations/${file}.sql`,
        import.meta.url
      ),
      'utf8'
    )
  );

beforeAll(async () => {
  await db.exec(`
 create role anon; create role authenticated; create role service_role;
 create table stories(slug text primary key,is_published boolean);
 insert into stories values('mosun',true),('christmas-carol',true),('honmono',true),('new-story',false);`);
  await migrate('20261215120000_mosun_poll_votes');
  await migrate('20261215140000_mosun_poll_results_first_vote');
  await migrate('20261215170000_story_poll_votes');
  await db.exec(`
 insert into mosun_poll_votes(voter_hash,choice,other_answer) values(repeat('a',64),'other','답변');
 insert into story_poll_votes(story_slug,voter_hash,choice) values('christmas-carol',repeat('a',64),'past'),('honmono',repeat('a',64),'smooth');`);
  await migrate('20261221073500_brahms_story_poll');
  await migrate('20261221080000_admin_story_polls');
  await migrate('20261221104000_story_first_heading');
}, 30000);
afterAll(async () => {
  await db.close();
});

it('기존 선택과 직접 쓴 답변을 보존하고 관리자에게만 합계를 제공한다', async () => {
  const result =
    await db.query(`select story_poll_totals('mosun') m,story_poll_totals('christmas-carol') c,story_poll_totals('honmono') h,other_answer,
 has_function_privilege('anon','story_poll_totals(text)','execute') a,
 has_function_privilege('authenticated','story_poll_totals(text)','execute') u,
 has_function_privilege('service_role','story_poll_totals(text)','execute') s from mosun_poll_votes`);
  expect(result.rows).toEqual([
    {
      m: { other: 1 },
      c: { past: 1 },
      h: { smooth: 1 },
      other_answer: '답변',
      a: false,
      u: false,
      s: true,
    },
  ]);
  await expect(
    db.exec("delete from stories where slug='mosun'")
  ).rejects.toThrow('story_poll_locked');
  await expect(
    db.exec("update stories set slug='changed' where slug='honmono'")
  ).rejects.toThrow('story_poll_locked');
  await expect(
    db.exec(
      "insert into story_poll_votes(story_slug,voter_hash,choice) values('christmas-carol',repeat('c',64),'invalid')"
    )
  ).rejects.toThrow();
});

it('공개 후에만 등록된 선택지를 받으며 첫 표가 있으면 의미와 원본을 보호한다', async () => {
  const vote = (choice = 'one') =>
    db.query(
      `insert into story_poll_votes(story_slug,voter_hash,choice) values('new-story',repeat('b',64),$1) on conflict do nothing`,
      [choice]
    );
  await db.exec(
    `update stories set poll='{"question":"질문","choices":[{"id":"one"},{"id":"two"}],"placement":"end","closed":false}' where slug='new-story'`
  );
  await expect(vote()).rejects.toThrow('story_poll_unavailable');
  await db.exec("update stories set is_published=true where slug='new-story'");
  await expect(vote('invalid')).rejects.toThrow('story_poll_unavailable');
  await vote();
  await vote('two');
  for (const change of [
    'poll=null',
    "poll=poll-'question'",
    "poll=poll-'choices'",
    "slug='another'",
  ]) {
    await expect(
      db.exec(`update stories set ${change} where slug='new-story'`)
    ).rejects.toThrow('story_poll_locked');
  }
  await expect(
    db.exec("delete from stories where slug='new-story'")
  ).rejects.toThrow('story_poll_locked');
  await db.exec(
    `update stories set poll=poll||'{"closed":true,"placement":"map"}'::jsonb where slug='new-story'`
  );
  await expect(vote()).rejects.toThrow('story_poll_unavailable');
  expect(
    (await db.query("select story_poll_totals('new-story') votes")).rows
  ).toEqual([{ votes: { one: 1 } }]);
});

it('기존 글은 기본값으로 남고 첫 제목을 바꿔도 투표 합계와 게시 상태를 유지한다', async () => {
  const snapshot = async () =>
    (
      await db.query<{
        is_published: boolean;
        votes: unknown;
        first_heading: string | null;
      }>(
        "select is_published,story_poll_totals(slug) as votes,first_heading from stories where slug='mosun'"
      )
    ).rows[0];
  const before = await snapshot();
  expect(before).toMatchObject({ is_published: true, first_heading: null });
  for (const first_heading of ['첫 장', '', null]) {
    await db.query("update stories set first_heading=$1 where slug='mosun'", [
      first_heading,
    ]);
    expect(await snapshot()).toEqual({ ...before, first_heading });
  }
  await expect(
    db.exec(
      "update stories set first_heading=repeat('x',61) where slug='mosun'"
    )
  ).rejects.toThrow();
});

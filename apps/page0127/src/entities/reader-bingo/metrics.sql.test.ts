import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, expect, it } from 'vitest';

import {
  type BingoMetrics,
  moments,
  momentsTitle,
  rankLabels,
  validateLabels,
} from './moments';

const sql = readFileSync(
  new URL(
    '../../../../../supabase/migrations/20261216040000_reader_bingo.sql',
    import.meta.url
  ),
  'utf8'
);
const pg = new PGlite();
// The immutable initial migration still seeds the historical title.
const initialTitle = '독서인 양심고백 빙고';
const visit = (
  id: string,
  selection: number | null,
  revision: number,
  guest = true,
  download: string | null = null,
  version = 1,
  source = 'other',
  post: string | null = null
) =>
  pg.query('select public.record_bingo_event($1,$2,$3,$4,$5,$6,$7,$8)', [
    version,
    id.repeat(64),
    guest,
    selection,
    revision,
    download,
    source,
    post,
  ]);
const signup = (id: string) =>
  pg.query('select public.convert_bingo_guest($1)', [id.repeat(64)]);
async function summary(version = 1) {
  return (
    await pg.query<{ stats: BingoMetrics }>(
      'select public.bingo_metrics($1) as stats',
      [version]
    )
  ).rows[0].stats;
}
const publish = async (
  previous: string,
  title: string,
  labels = moments.map((m) => m.text)
) =>
  (
    await pg.query<{ result: string }>(
      'select public.publish_bingo_edition(1,$1,$2,$3) as result',
      [previous, title, labels]
    )
  ).rows[0].result;
beforeAll(async () => {
  await pg.exec(
    'create role anon; create role authenticated; create role service_role bypassrls;'
  );
  await pg.exec(sql);
});
afterAll(() => pg.close());
it('초기 16칸과 PNG 기본 문구가 일치하고 빈칸, 중복, 줄 넘침은 차단한다', async () => {
  const labels = moments.map((m) => m.text);
  expect(
    (await pg.query('select title,labels from public.bingo_editions')).rows[0]
  ).toEqual({ title: initialTitle, labels });
  expect(validateLabels(labels)).toBeNull();
  for (const bad of [
    '',
    '1\n2\n3\n4',
    '12345678',
    labels[1].replaceAll('\n', ' '),
  ]) {
    expect(validateLabels([bad, ...labels.slice(1)])).toBeTruthy();
  }
});
it('익명과 일반 회원은 원본이나 집계 RPC에 접근할 수 없다', async () => {
  for (const role of ['anon', 'authenticated']) {
    await pg.exec('set role ' + role);
    try {
      await expect(
        pg.query('select * from public.bingo_responses')
      ).rejects.toThrow(/permission denied/);
      await expect(publish(initialTitle, '새 제목')).rejects.toThrow(
        /permission denied/
      );
      await expect(
        pg.query("select public.create_bingo_thread_post('권한 없음')")
      ).rejects.toThrow(/permission denied/);
      await expect(
        pg.query('select * from public.bingo_thread_posts')
      ).rejects.toThrow(/permission denied/);
      await expect(
        pg.query('select * from public.bingo_thread_visits')
      ).rejects.toThrow(/permission denied/);
      await expect(summary()).rejects.toThrow(/permission denied/);
      await expect(visit('a', 1, 1)).rejects.toThrow(/permission denied/);
      await expect(signup('a')).rejects.toThrow(/permission denied/);
      await expect(
        pg.query(
          'insert into public.bingo_editions select * from public.bingo_editions'
        )
      ).rejects.toThrow(/permission denied/);
    } finally {
      await pg.exec('reset role');
    }
  }
});
it('브라우저와 버전별 중복, 순서 역전, 체크 해제, 저장 재전송, 신규 가입 유효 기간', async () => {
  await pg.exec('set role service_role');
  const id = '10000000-0000-4000-8000-000000000001';
  const save = '20000000-0000-4000-8000-000000000002';
  await visit('a', 0, 1, true, id);
  expect(await summary()).toMatchObject({
    participants: 0,
    downloads: 1,
    guests: 0,
  });
  await visit('a', 3, 3, true, save);
  await visit('a', 1, 2, true, save);
  await visit('a', 2, 4, false);
  await visit('b', 1, 1, false);
  await visit('c', 32768, 1);
  await visit('d', 2, 1);
  await visit('d', 0, 2);
  await pg.exec(
    "update public.bingo_responses set first_at=now()-interval '8 days' where visitor=repeat('c',64)"
  );
  await signup('b');
  await signup('c');
  await signup('a');
  await signup('a');
  const stats = await summary();
  expect(stats).toMatchObject({
    participants: 4,
    guests: 3,
    downloads: 2,
    signups: 1,
  });
  expect(stats.counts).toEqual([1, 1, ...Array(13).fill(0), 1]);
  expect(
    rankLabels(
      moments.map((m) => m.text),
      stats.counts
    )
      .slice(0, 4)
      .map((r) => r.rank)
  ).toEqual([1, 1, 1, 4]);
  expect(await publish(initialTitle, initialTitle)).toBe('unchanged');
  expect(await publish(initialTitle, momentsTitle)).toBe('saved');
  expect(await publish(initialTitle, '늦은 수정')).toBe('conflict');
  expect(await summary()).toEqual(stats);
  const labels = moments.map((m) => m.text);
  labels[1] = '새 문항';
  await expect(
    publish(momentsTitle, '틀린 판', labels.slice(1))
  ).rejects.toThrow();
  expect(await publish(momentsTitle, '새 제목', labels)).toBe('saved');
  expect(await publish(momentsTitle, '늦은 수정')).toBe('conflict');
  expect(
    (
      await pg.query(
        'select version,title from public.bingo_editions order by version'
      )
    ).rows
  ).toEqual([
    { version: 1, title: momentsTitle },
    { version: 2, title: '새 제목' },
  ]);
  expect(await summary(2)).toMatchObject({
    participants: 0,
    guests: 0,
    downloads: 0,
    signups: 0,
  });
  await visit('d', 4, 3, true, null, 2);
  await signup('d');
  expect(await summary(2)).toMatchObject({ participants: 1, signups: 1 });
  expect(await summary()).toEqual(stats);
  await expect(visit('a', 65536, 5)).rejects.toThrow();
  await expect(visit('a', 1, 5, true, null, 3)).rejects.toThrow();
});

it('방문만 한 경우, 경로가 다른 재방문, 가입, 이미지 저장과 순위를 첫 경로에 귀속한다', async () => {
  await pg.exec('set role service_role;begin');
  try {
    const before = await summary();
    const save = '30000000-0000-4000-8000-000000000001';
    await visit('e', null, 1, true, null, 1, 'threads');
    await visit('e', null, 2, true, null, 1, 'banner');
    await visit('f', null, 3, true, null, 1, 'toc');
    const viewed = await summary();
    expect(viewed.visitors).toBe(before.visitors + 2);
    expect(viewed.participants).toBe(before.participants);
    expect(viewed.sources.threads).toMatchObject({
      visitors: 1,
      participants: 0,
      guests: 0,
    });
    await visit('e', 5, 7, true, null, 1, 'toc');
    await visit('e', 5, 8, true, save, 1, 'banner');
    await visit('e', null, 9, true, null, 1, 'other');
    await signup('e');
    const result = await summary();
    expect(result.sources.threads).toEqual({
      visitors: 1,
      participants: 1,
      guests: 1,
      signups: 1,
      downloads: 1,
      counts: [1, 0, 1, ...Array(13).fill(0)],
    });
    expect(result.sources.banner.visitors).toBe(0);
    expect(result.sources.toc).toMatchObject({
      visitors: 1,
      participants: 0,
      signups: 0,
      downloads: 0,
    });
    for (const key of [
      'visitors',
      'participants',
      'downloads',
      'guests',
      'signups',
    ] as const) {
      expect(
        Object.values(result.sources).reduce((sum, row) => sum + row[key], 0)
      ).toBe(result[key]);
    }
    await expect(
      visit('9', null, 4, true, null, 1, 'unapproved')
    ).rejects.toThrow();
  } finally {
    await pg.exec('rollback;reset role');
  }
});

it('같은 브라우저의 두 글 방문은 각각 한 번, 참여·저장·가입은 첫 글에만 집계한다', async () => {
  await pg.exec('set role service_role;begin');
  try {
    const create = async (label: string) =>
      (
        await pg.query<{ code: string }>(
          'select public.create_bingo_thread_post($1) as code',
          [label]
        )
      ).rows[0].code;
    const first = await create('아침 글'),
      second = await create('저녁 글');
    expect(first).toMatch(/^[a-f0-9]{12}$/);
    expect(first).not.toBe(second);
    const ver = (
      await pg.query<{ n: number }>(
        'select max(version) n from public.bingo_editions'
      )
    ).rows[0].n;
    const before = await summary(ver);
    const save = '60000000-0000-4000-8000-000000000001';
    await visit('e', null, 1, true, null, ver, 'threads', first);
    await visit('e', null, 2, true, null, ver, 'threads', second);
    await visit('e', 5, 3, true, save, ver, 'threads', second);
    await visit('e', 5, 3, true, save, ver, 'threads', second);
    await signup('e');
    await visit('f', null, 4, true, null, ver, 'banner', first);
    await visit('f', 4, 5, true, null, ver, 'threads', second);
    await visit('8', null, 6, true, null, ver, 'threads', 'unknown');
    await visit('9', null, 7, true, null, ver, 'threads');
    const after = await summary(ver);
    expect(after.posts.find((r) => r.code === first)).toMatchObject({
      label: '아침 글',
      reach: 1,
      visitors: 1,
      participants: 1,
      guests: 1,
      signups: 1,
      downloads: 1,
    });
    expect(after.posts.find((r) => r.code === second)).toMatchObject({
      label: '저녁 글',
      reach: 2,
      visitors: 0,
      participants: 0,
      guests: 0,
      signups: 0,
      downloads: 0,
    });
    expect(after.posts.find((r) => r.code === 'general')!.reach).toBe(
      before.posts.find((r) => r.code === 'general')!.reach + 2
    );
    for (const key of [
      'visitors',
      'participants',
      'guests',
      'signups',
      'downloads',
    ] as const)
      expect(after.posts.reduce((sum, row) => sum + row[key], 0)).toBe(
        after.sources.threads[key]
      );
    expect(after.visitors).toBe(before.visitors + 4);
    if (ver > 1)
      expect(
        (await summary(ver - 1)).posts.map((row) => row.code)
      ).not.toContain(first);
    await pg.exec(
      'insert into public.bingo_editions(version,title,labels) select version+1,title,labels from public.bingo_editions order by version desc limit 1'
    );
    await visit('e', null, 8, true, null, ver + 1, 'threads', second);
    expect(
      (await summary(ver + 1)).posts.find((r) => r.code === second)
    ).toMatchObject({ reach: 1, visitors: 1, participants: 0 });
    expect(await summary(ver)).toEqual(after);
    await expect(create('아침 글')).rejects.toThrow();
  } finally {
    await pg.exec('rollback;reset role');
  }
});

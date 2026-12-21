import { summarizeRum } from '@repo/quality/rum';
import { createClient } from '@supabase/supabase-js';
import { afterEach, expect, it, vi } from 'vitest';

import { createAdminClient } from '@/shared/config/supabase/admin';

import { getQualityDashboard } from './getQualityDashboard';
import { readRumSamples } from './readRumSamples';

vi.mock('@/shared/config/supabase/admin', () => ({
  createAdminClient: vi.fn(),
}));
vi.mock('@/shared/lib/admin/assertAdmin', () => ({ assertAdmin: vi.fn() }));

afterEach(() => vi.restoreAllMocks());

const now = Date.parse('2026-12-21T06:00:00Z');
const at = '2026-12-19T06:00:00.123456+00:00';
const samples = (n: number) =>
  Array.from({ length: n }, (_, i) => ({
    id: n - i,
    received_at: i < 1200 ? at : '2026-12-01T12:00:00+00:00',
    metric: 'lcp' as const,
    route: i % 10 === 0 ? '/[username]' : '/',
    value: i < 1000 ? 3200 : 2100,
  }));

// Supabase의 실제 요청을 메모리에서 처리한다. 첫 1,200건은 수집 시각이 같다.
function fixture(
  n: number,
  fault?: 'error' | 'empty' | 'repeat' | 'count',
  pageSize = 1000
) {
  const rows = samples(n);
  const requests: URLSearchParams[] = [];
  const client = createClient('https://test.invalid', 'test', {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: async (input, init) => {
        const url = new URL(String(input));
        if (!url.pathname.endsWith('/quality_rum_samples'))
          return Response.json([]);
        const q = url.searchParams;
        requests.push(q);
        const cursor = q.get('or');
        if (cursor && fault === 'error')
          return Response.json({ message: 'failed' }, { status: 400 });
        const start = cursor
          ? rows.findIndex(
              (r) =>
                cursor ===
                `(received_at.lt.${r.received_at},and(received_at.eq.${r.received_at},id.lt.${r.id}))`
            ) + 1
          : 0;
        const size = Math.min(pageSize, Number(q.get('limit')));
        const page =
          cursor && fault === 'empty' ? [] : rows.slice(start, start + size);
        if (cursor && fault === 'repeat') page[0] = rows[0];
        const exact = new Headers(init?.headers)
          .get('prefer')
          ?.includes('count=exact');
        return Response.json(page, {
          headers: {
            'content-range': `*/${exact && fault !== 'count' ? n : '*'}`,
          },
        });
      },
    },
  });
  vi.mocked(createAdminClient).mockReturnValue(client);
  return { client, requests, rows };
}

it.each([0, 999, 1000, 1001, 10_000, 10_001])(
  '28일 창의 %i행에서 실제 초과만 일부 집계로 알린다',
  async (n) => {
    const { client, requests, rows } = fixture(n);
    const result = await readRumSamples(client, now);
    expect(result.rows).toEqual(rows.slice(0, 10_000));
    expect(result.partial).toEqual(
      n > 10_000
        ? {
            included: 10_000,
            total: n,
            oldest: rows[9999].received_at,
            newest: at,
          }
        : null
    );
    expect(requests).toHaveLength(
      Math.max(1, Math.ceil(Math.min(n, 10_000) / 1000))
    );
    for (const q of requests) {
      expect(q.get('env')).toBe('eq.production');
      expect(q.getAll('received_at')).toEqual([
        'gte.2026-11-23T06:00:00.000Z',
        'lt.2026-12-21T06:00:00.000Z',
      ]);
      expect(q.get('order')).toBe('received_at.desc,id.desc');
    }
  }
);

it('최신 1,000건과 28일 전체의 화면별 p75를 구분하고 일별·전체 표본도 일치시킨다', async () => {
  const { rows } = fixture(5000);
  const before = summarizeRum(
    rows.slice(0, 1000).filter((r) => r.route === '/[username]')
  );
  expect(before[0]).toMatchObject({ count: 100, p75: 3200 });
  const { rum } = await getQualityDashboard();
  expect(
    rum?.routes?.find((r) => r.route === '/[username]')?.summary
  ).toMatchObject({ count: 500, p75: 2100 });
  expect(rum?.summaries[0]).toMatchObject({ count: 5000, p75: 2100 });
  expect(rum?.trend.map((day) => day.count)).toEqual([3800, 1200]);
  expect(rum?.truncated).toBe(false);
});

it.each(['error', 'empty', 'repeat', 'count'] as const)(
  '%s 응답은 0건 또는 부분 성공으로 표시하지 않는다',
  async (fault) => {
    fixture(1100, fault);
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const result = await getQualityDashboard();
    expect(result.rum).toBeNull();
    expect(result.fieldHistory).toEqual([]);
  }
);

it('서버가 1,000건 미만씩 반환해도 28일 끝까지 이어 읽는다', async () => {
  const { requests } = fixture(2050, undefined, 700);
  const { rum } = await getQualityDashboard();
  expect(requests).toHaveLength(3);
  expect(rum?.summaries[0].count).toBe(2050);
  expect(rum?.truncated).toBe(false);
});

it('빈 창은 실패와 구분하고 상한 초과 시 실제 읽은 범위를 전달한다', async () => {
  fixture(0);
  expect((await getQualityDashboard()).rum).toMatchObject({
    truncated: false,
    summaries: [],
    trend: [],
  });
  const { rows } = fixture(10001);
  expect((await getQualityDashboard()).rum).toMatchObject({
    truncated: true,
    partial: {
      total: 10001,
      included: 10000,
      oldest: rows[9999].received_at,
      newest: at,
    },
    summaries: [{ count: 10000 }],
  });
});

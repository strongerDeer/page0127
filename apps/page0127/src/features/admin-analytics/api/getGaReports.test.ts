import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { parseDateRange } from '@/shared/lib/admin/dateRange';

import { HUMAN_FILTER, REPORTS, toRunReportRequest } from '../lib/ga4Reports';
import { getGaReports } from './getGaReports';

vi.mock('@/shared/lib/admin/assertAdmin', () => ({ assertAdmin: vi.fn() }));
vi.mock('@/shared/lib/google/serviceAccount', () => ({
  getCachedGoogleAccessToken: vi.fn().mockResolvedValue('test-token'),
  missingGoogleConfig: vi.fn().mockReturnValue([]),
}));
vi.mock('next/cache', () => ({ unstable_cache: (load: unknown) => load }));

type Batch = ReturnType<typeof toRunReportRequest>[];
const batches: Batch[] = [];
const now = new Date('2026-12-13T04:00:00Z');

beforeEach(() => {
  batches.length = 0;
  vi.stubEnv('GA4_PROPERTY_ID', 'test');
  vi.stubGlobal(
    'fetch',
    vi.fn((_url: string, { body }: { body: string }) => {
      const { requests } = JSON.parse(body) as { requests: Batch };
      batches.push(requests);
      return Response.json({ reports: requests.map(() => ({ rows: [] })) });
    })
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('방문 지표 기간 비교', () => {
  it('오늘을 뺀 기간과 직전 같은 길이 기간에 같은 네 가지 보고서를 조회한다', async () => {
    const result = await getGaReports(parseDateRange({ range: '7d' }, now));
    if (result.status !== 'ok') throw new Error(result.status);

    const requestsFor = (startDate: string, endDate: string) =>
      batches.flat().filter(({ dateRanges }) => {
        const [dates] = dateRanges;
        return dates.startDate === startDate && dates.endDate === endDate;
      });

    expect(batches.every((batch) => batch.length <= 5)).toBe(true);
    expect(requestsFor('2026-12-07', '2026-12-13')).toHaveLength(
      REPORTS.length - 1
    );
    // 요일 차트에 지난 일요일을 포함하기 위해 국내 일별 방문자만 하루 더 조회한다.
    const history = requestsFor('2026-12-06', '2026-12-13');
    expect(history).toHaveLength(1);
    expect(history[0]).toMatchObject({
      dimensions: [{ name: 'date' }],
      dimensionFilter: HUMAN_FILTER,
    });
    const current = requestsFor('2026-12-07', '2026-12-12');
    const previous = requestsFor('2026-12-01', '2026-12-06');
    expect(current).toHaveLength(4);
    expect(
      previous.map(({ dateRanges: _dates, ...request }) => request)
    ).toEqual(current.map(({ dateRanges: _dates, ...request }) => request));
    expect(result.comparison).toEqual({
      current: {
        summary: { rows: [] },
        humanSummary: { rows: [] },
        channel: { rows: [] },
        device: { rows: [] },
      },
      previous: {
        summary: { rows: [] },
        humanSummary: { rows: [] },
        channel: { rows: [] },
        device: { rows: [] },
      },
    });
  });

  it('이미 끝난 기간을 고르면 현재 비교에 선택 기간의 보고서를 재사용한다', async () => {
    const range = parseDateRange(
      { range: 'custom', from: '2026-12-04', to: '2026-12-07' },
      now
    );
    const result = await getGaReports(range);
    if (result.status !== 'ok') throw new Error(result.status);

    expect(result.comparison?.current).toBe(result.reports);
    expect(batches.flat()).toHaveLength(REPORTS.length + 4);
  });

  it('오늘 하루만 보면 비교 보고서를 조회하지 않는다', async () => {
    const result = await getGaReports(parseDateRange({ range: 'today' }, now));
    if (result.status !== 'ok') throw new Error(result.status);

    expect(result.comparison).toBeNull();
    expect(batches.flat()).toHaveLength(REPORTS.length);
  });
});

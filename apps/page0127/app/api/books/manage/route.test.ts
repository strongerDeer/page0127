import { shouldShowReadCount } from '@repo/ui';
import { createClient } from '@supabase/supabase-js';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getBookReadings } from '@/entities/book/api/getBookReadings';

import { GET } from './route';

const { getSupabaseClient } = vi.hoisted(() => ({
  getSupabaseClient: vi.fn(),
}));

vi.mock('../../_helpers/auth', () => ({
  getCurrentUser: async () => ({ user: { id: 'reader' }, error: null }),
  getSupabaseClient,
}));

vi.mock('@/shared/config/supabase/server', () => ({
  createClient: getSupabaseClient,
}));

const isbn = '9788937460023';
const makeRecord = (id: string, date: string | null, readCount: number) => ({
  id,
  isbn,
  user_id: 'reader',
  title: '테스트 판본',
  author: '테스트 저자',
  status: 'completed',
  is_public: true,
  read_count: readCount,
  created_at: '2026-12-16T08:00:00Z',
  completed_date: date,
  completed_year: null as number | null,
  rating: 3,
  is_life_book: false,
  one_line_review: '테스트 기록',
});

const first = {
  ...makeRecord('01', null, 3),
  completed_year: 2020,
  title: '예전 제목',
  is_public: false,
};
const second = makeRecord('02', '2023-02-12', 2);
const third = makeRecord('03', '2025-01-01', 3);
let records: ReturnType<typeof makeRecord>[];

beforeEach(() => {
  records = [];
  getSupabaseClient.mockResolvedValue(
    createClient('https://test.invalid', 'test-key', {
      auth: { autoRefreshToken: false, persistSession: false },
      global: {
        fetch: async (url) => {
          const params = new URL(String(url)).searchParams;
          const editions = params.get('isbn');
          const searchTokens = params
            .getAll('or')
            .map((filter) => filter.split('%')[1]);
          const after = params.get('id')?.slice(3) ?? '';
          const offset = Number(params.get('offset') ?? 0);
          const rows = records.filter(
            (row) =>
              params.get('user_id') === `eq.${row.user_id}` &&
              (!editions ||
                editions.slice(4, -1).split(',').includes(row.isbn)) &&
              (params.get('is_public') !== 'eq.true' || row.is_public) &&
              searchTokens.every(
                (token) =>
                  row.title.includes(token) || row.author.includes(token)
              ) &&
              row.id > after
          );
          if (params.get('order')?.startsWith('id.'))
            rows.sort((a, b) => a.id.localeCompare(b.id));
          const limit = Number(params.get('limit') ?? rows.length);
          const page = rows.slice(offset, offset + limit);
          const fields = params.get('select')?.split(',') ?? [];
          return Response.json(
            page.map((row) =>
              Object.fromEntries(
                Object.entries(row).filter(([key]) => fields.includes(key))
              )
            ),
            { headers: { 'Content-Range': `0-${page.length}/${rows.length}` } }
          );
        },
      },
    })
  );
});

async function readManage(query = '') {
  const response = await GET(
    new Request(`http://localhost/api/books/manage?${query}`)
  );
  expect(response.status).toBe(200);
  return (await response.json()) as {
    records: { id: string; read_count: number; is_public: boolean }[];
    total: number;
  };
}

async function expectMatchingOrder(expected: [string, number][]) {
  const [manage, detail] = await Promise.all([
    readManage(),
    getBookReadings('reader', isbn, true),
  ]);
  expect(manage.total).toBe(expected.length);
  expect(manage.records.map((row) => [row.id, row.read_count])).toEqual(
    expected
  );
  expect(detail.map((row) => [row.id, row.reading_number])).toEqual(
    [...expected].reverse()
  );
}

describe('독서 기록 회독 순번', () => {
  it('첫 회독 삭제 전후에 관리와 상세의 순번이 일치한다', async () => {
    records = [first, second];
    await expectMatchingOrder([
      ['01', 1],
      ['02', 2],
    ]);

    records = [second];
    await expectMatchingOrder([['02', 1]]);
    const detail = await getBookReadings('reader', isbn, false);
    expect(shouldShowReadCount(detail[0].reading_number)).toBe(false);
    expect(detail).toMatchObject([
      {
        id: '02',
        completed_date: '2023-02-12',
        rating: 3,
        is_public: true,
        reading_number: 1,
      },
    ]);
  });

  it('중간 회독 삭제 뒤 번호를 당기고 다시 기록하면 이어서 센다', async () => {
    records = [first, second, third];
    await expectMatchingOrder([
      ['01', 1],
      ['02', 2],
      ['03', 3],
    ]);

    records = [first, third];
    await expectMatchingOrder([
      ['01', 1],
      ['03', 2],
    ]);

    records.push(makeRecord('04', '2026-01-01', 4));
    await expectMatchingOrder([
      ['01', 1],
      ['03', 2],
      ['04', 3],
    ]);
  });

  it('관리 목록을 필터해도 내 순번을 유지하고 공개 상세는 비공개 기록을 세지 않는다', async () => {
    records = [first, second];
    const manage = await readManage(
      `visibility=public&search=${encodeURIComponent(second.title)}`
    );
    expect(manage.total).toBe(1);
    expect(manage.records).toMatchObject([{ id: '02', read_count: 2 }]);
    expect(await getBookReadings('reader', isbn, false)).toMatchObject([
      { id: '02', reading_number: 1 },
    ]);
  });

  it('다른 판본 및 다른 사용자의 기록은 별도로 센다', async () => {
    records = [
      first,
      second,
      { ...third, isbn: '9788937460449' },
      { ...makeRecord('04', '2010-01-01', 7), user_id: 'other' },
    ];
    const manage = await readManage();
    expect(manage.records.map((row) => [row.id, row.read_count])).toEqual([
      ['01', 1],
      ['02', 2],
      ['03', 1],
    ]);
  });

  it('이력이 한 번에 조회되는 한도를 넘겨도 다음 페이지를 센다', async () => {
    records = Array.from({ length: 501 }, (_, index) =>
      makeRecord(String(index + 1).padStart(4, '0'), '2024-01-01', 1)
    );

    const manage = await readManage('page=10');
    expect(manage.total).toBe(501);
    expect(manage.records).toMatchObject([{ id: '0501', read_count: 501 }]);
    expect(await getBookReadings('reader', isbn, true)).toHaveLength(501);
  });
});

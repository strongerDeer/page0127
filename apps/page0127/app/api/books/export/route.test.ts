import { NextRequest } from 'next/server';

import { expect, it, vi } from 'vitest';

import { parseImportText } from '@/features/book-import/model/parseImportText';

import { GET } from './route';

const { select, eq, range } = vi.hoisted(() => ({
  select: vi.fn(),
  eq: vi.fn(),
  range: vi.fn(),
}));

vi.mock('../../_helpers/auth', () => ({
  getCurrentUser: async () => ({ user: { id: 'reader' }, error: null }),
  getSupabaseClient: async () => ({ from: () => ({ select }) }),
}));

it('소유자 메모와 태그를 내보낸 CSV에서 다시 읽을 수 있다', async () => {
  const memo = '- 비공개 메모, "인용"\n  다음 줄  ';
  select.mockReturnValue({ eq });
  eq.mockReturnValue({ order: vi.fn().mockReturnThis(), range });
  range.mockResolvedValue({
    data: [
      {
        isbn: '9788937460449',
        title: '데미안',
        status: 'completed',
        read_count: 1,
        is_public: true,
        created_at: '2026-11-04T00:00:00Z',
        book_memos: { memo },
        tags: ['소설', '다시 읽기'],
      },
    ],
    error: null,
  });

  const response = await GET(
    new NextRequest('http://localhost/api/books/export?format=csv')
  );
  expect(response.status).toBe(200);
  expect(select).toHaveBeenCalledWith(
    expect.stringContaining('book_memos(memo)')
  );
  expect(eq).toHaveBeenCalledWith('user_id', 'reader');
  expect(parseImportText(await response.text()).rows[0]).toMatchObject({
    isPublic: true,
    personalMemo: memo,
    tags: ['소설', '다시 읽기'],
  });
});

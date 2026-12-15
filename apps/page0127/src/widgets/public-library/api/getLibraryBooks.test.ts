import { describe, expect, it, vi } from 'vitest';

import { createClient } from '@/shared/config/supabase/server';

import { createTestBook } from '@/entities/book/model/createTestBook';

import { getLibraryBooks, getLibraryBooksOrNull } from './getLibraryBooks';

vi.mock('server-only', () => ({}));
vi.mock('@/shared/config/supabase/server', () => ({ createClient: vi.fn() }));

const prepare = () => {
  const books = ['1', '2', '3', '4', '5'].map((isbn) =>
    createTestBook({
      isbn,
      title: '나루토 ' + isbn,
      author: '작가',
      publisher: isbn === '4' ? '다른 출판사' : '출판사',
      is_public: isbn !== '5',
    })
  );
  const lookup = vi.fn().mockResolvedValue({
    data: [
      { isbn: '1', width_mm: 128, height_mm: 188, thickness_mm: 20 },
      { isbn: '2', width_mm: 128, height_mm: 188, thickness_mm: 21 },
    ],
    error: null,
  });
  const query = {
    select: () => query,
    eq: () => query,
    order: () => query,
    range: () => ({ data: books, error: null }),
    in: lookup,
  };
  vi.mocked(createClient).mockResolvedValue({
    from: () => query,
  } as unknown as Awaited<ReturnType<typeof createClient>>);
  return lookup;
};

describe('서재 판형 조회', () => {
  it('공개 도서의 판형을 일괄 조회하고 같은 시리즈의 누락값만 채운다', async () => {
    const lookup = prepare();
    const result = await getLibraryBooksOrNull('reader', false);
    expect(lookup).toHaveBeenCalledExactlyOnceWith('isbn', [
      '1',
      '2',
      '3',
      '4',
    ]);
    expect(result?.map((b) => b.shelf_height_mm)).toEqual([
      188,
      188,
      188,
      210,
      undefined,
    ]);
  });
  it('자라는 서재에서는 이미 별도 조회하는 판형을 중복 요청하지 않는다', async () => {
    const lookup = prepare();
    await getLibraryBooks('reader', false);
    expect(lookup).not.toHaveBeenCalled();
  });
});

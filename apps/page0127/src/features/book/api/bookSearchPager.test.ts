import { describe, expect, it, vi } from 'vitest';

import { createBookSearchPager } from './bookSearchPager';

import type {
  BookSearchScope,
  ProviderBook,
} from '@/shared/api/book-provider/types';

const book = (id: number) => {
  const prefix = `978${String(id).padStart(9, '0')}`;
  const sum = [...prefix].reduce(
    (total, digit, index) => total + Number(digit) * (index % 2 ? 3 : 1),
    0
  );
  return {
    isbn: prefix + ((10 - (sum % 10)) % 10),
    title: `책 ${id}`,
    source: 'yes24',
  } as ProviderBook;
};
const invalid = { ...book(0), isbn: '0000000000000' };
const books = (length: number, first = 1) =>
  Array.from({ length }, (_, i) => book(first + i));
const controller = new AbortController();

const mockProvider = (raw: ProviderBook[]) =>
  vi.fn(
    async ({
      page,
      maxResults,
    }: {
      page: number;
      maxResults: number;
      scope: BookSearchScope;
    }) => ({
      page,
      items: raw.slice((page - 1) * maxResults, page * maxResults),
      totalResults: raw.length,
    })
  );

describe('등록 가능한 도서 기준 페이징', () => {
  it.each([0, 10, 11])(
    '%i건의 끝에서 다음 쪽을 정확히 확인한다',
    async (size) => {
      const fetchWindow = mockProvider(books(size));
      const pager = createBookSearchPager(fetchWindow, 10, false);
      const first = await pager.loadPage(1, controller.signal);
      expect(first).toMatchObject({
        books: books(Math.min(size, 10)),
        hasNext: size === 11,
        needsCheck: false,
      });
      if (size === 11) {
        expect(await pager.loadPage(2, controller.signal)).toMatchObject({
          books: [book(11)],
          hasNext: false,
        });
        expect(pager.readPage(1)).toEqual(first);
      }
      expect(fetchWindow).toHaveBeenCalledTimes(1);
    }
  );

  it('원본 82건을 순서대로 고유 ISBN 54권과 6쪽으로 보여 준다', async () => {
    const raw = [
      ...books(23),
      ...Array<ProviderBook>(8).fill(invalid),
      ...books(22, 24),
      ...books(6, 17),
      ...Array<ProviderBook>(14).fill(invalid),
      ...books(9, 46),
    ];
    const fetchWindow = mockProvider(raw);
    const pager = createBookSearchPager(fetchWindow, 10, true);
    const visible: ProviderBook[] = [];
    const counts = [];
    for (let page = 1; page <= 6; page += 1) {
      const result = await pager.loadPage(page, controller.signal);
      counts.push(result.books.length);
      visible.push(...result.books);
      expect(result.hasNext).toBe(page < 6);
      expect(result.needsCheck).toBe(false);
      if (page === 1) expect(fetchWindow).toHaveBeenCalledTimes(1);
    }
    expect(raw).toHaveLength(82);
    expect(counts).toEqual([10, 10, 10, 10, 10, 4]);
    expect(visible).toEqual(books(54));
    expect(fetchWindow).toHaveBeenCalledTimes(6);
    expect(fetchWindow.mock.calls.map(([options]) => options.scope)).toEqual([
      'both',
      'bookstore',
      'bookstore',
      'bookstore',
      'bookstore',
      'bookstore',
    ]);
    expect(pager.readPage(5).books).toEqual(books(10, 41));
    expect(fetchWindow).toHaveBeenCalledTimes(6);
  });

  it('중간에 빈 묶음이 있어도 다음 묶음을 확인하고 끝으로 표시하지 않는다', async () => {
    const fetchWindow = mockProvider([
      ...books(10),
      ...Array<ProviderBook>(20).fill(invalid),
      ...books(5, 11),
    ]);
    const pager = createBookSearchPager(fetchWindow, 10, false);
    expect(await pager.loadPage(1, controller.signal)).toMatchObject({
      books: books(10),
      hasNext: true,
      needsCheck: false,
    });
    expect(fetchWindow).toHaveBeenCalledTimes(3);
    expect(pager.readPage(2).books).toEqual(books(5, 11));
  });

  it('한 번에 세 묶음으로 제한하고 다음 동작은 확인한 묶음을 건너뛴다', async () => {
    const fetchWindow = mockProvider([
      ...Array<ProviderBook>(45).fill(invalid),
      ...books(11),
    ]);
    const pager = createBookSearchPager(fetchWindow, 10, false);
    expect(await pager.loadPage(1, controller.signal)).toMatchObject({
      books: [],
      hasNext: false,
      needsCheck: true,
    });
    expect(fetchWindow).toHaveBeenCalledTimes(3);
    expect(await pager.loadPage(1, controller.signal)).toMatchObject({
      books: books(10),
      hasNext: true,
      needsCheck: false,
    });
    expect(fetchWindow.mock.calls.map(([options]) => options.page)).toEqual([
      1, 2, 3, 4,
    ]);
  });

  it('한 출처가 실패하면 결과를 보존하고 실패한 창만 재시도한다', async () => {
    const manual = {
      ...book(31),
      isbn: 'manual:31',
      source: 'manual',
    } as const;
    const fetchWindow = vi
      .fn()
      .mockResolvedValueOnce({
        items: books(15),
        totalResults: 15,
        catalogItems: [],
        page: 1,
        failedSources: ['catalog'],
      })
      .mockResolvedValueOnce({
        items: [],
        totalResults: 0,
        catalogItems: [manual],
        catalogTotalResults: 1,
        page: 1,
      });
    const pager = createBookSearchPager(fetchWindow, 10, true);
    expect(await pager.loadPage(1, controller.signal)).toMatchObject({
      books: books(10),
      hasNext: false,
      needsCheck: true,
      failed: true,
    });
    expect(await pager.loadPage(1, controller.signal)).toMatchObject({
      books: books(10),
      catalogBooks: [manual],
      hasNext: true,
      needsCheck: false,
      failed: false,
    });
    expect(
      fetchWindow.mock.calls.map(([options]) => [options.scope, options.page])
    ).toEqual([
      ['both', 1],
      ['catalog', 1],
    ]);
  });

  it('앞서 확인한 결과로 돌아갈 수 있고 실패한 다음 묶음에서 이어간다', async () => {
    const fetchWindow = mockProvider(books(30));
    fetchWindow
      .mockResolvedValueOnce({ page: 1, items: books(15), totalResults: 30 })
      .mockRejectedValueOnce(new Error('Network failure'));
    const pager = createBookSearchPager(fetchWindow, 10, false);
    const first = await pager.loadPage(1, controller.signal);
    expect(await pager.loadPage(2, controller.signal)).toMatchObject({
      books: books(5, 11),
      hasNext: false,
      needsCheck: true,
      failed: true,
    });
    expect(pager.readPage(1)).toEqual(first);
    expect(await pager.loadPage(2, controller.signal)).toMatchObject({
      books: books(10, 11),
      hasNext: true,
      needsCheck: false,
    });
    expect(fetchWindow.mock.calls.map(([options]) => options.page)).toEqual([
      1, 2, 2,
    ]);
  });

  it('새 검색에 취소된 응답은 저장하지 않는다', async () => {
    const abort = new AbortController();
    const fetchWindow = vi.fn(async () => {
      abort.abort();
      return { items: books(15), totalResults: 15, page: 1 };
    });
    const pager = createBookSearchPager(fetchWindow, 10, false);
    await expect(pager.loadPage(1, abort.signal)).rejects.toMatchObject({
      name: 'AbortError',
    });
    expect(pager.readPage(1).books).toEqual([]);
  });
});

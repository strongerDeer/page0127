import { isValidIsbn13 } from '@/shared/lib/isbn';

import type {
  BookSearchScope,
  BookSearchSource,
  ProviderBook,
  ProviderSearchResult,
} from '@/shared/api/book-provider/types';

const MAX_WINDOWS_PER_ACTION = 3;
const SEARCH_TIMEOUT_MS = 4500;

type Source = {
  name: BookSearchSource;
  books: ProviderBook[];
  seen: Set<string>;
  nextWindow: number;
  rawTotal: number;
  exhausted: boolean;
};

type FetchWindow = (options: {
  page: number;
  maxResults: number;
  scope: BookSearchScope;
  signal: AbortSignal;
}) => Promise<ProviderSearchResult>;

export type BookSearchPage = {
  page: number;
  books: ProviderBook[];
  catalogBooks: ProviderBook[];
  hasNext: boolean;
  needsCheck: boolean;
  failed: boolean;
};

export const createBookSearchPager = (
  fetchWindow: FetchWindow,
  pageSize: number,
  includeCatalog: boolean
) => {
  const windowSize = pageSize + 5;
  const newSource = (name: BookSearchSource): Source => ({
    name,
    books: [],
    seen: new Set(),
    nextWindow: 1,
    rawTotal: 0,
    exhausted: false,
  });
  const bookstore = newSource('bookstore');
  const catalog = includeCatalog ? newSource('catalog') : null;
  const sources = catalog ? [bookstore, catalog] : [bookstore];

  const neededSources = (end: number) => {
    const hasLookahead = sources.some(({ books }) => books.length > end);
    return sources.filter(
      ({ books, exhausted }) =>
        !exhausted && (hasLookahead ? books.length < end : books.length <= end)
    );
  };

  const readPage = (page: number): BookSearchPage => {
    const end = pageSize * page;
    const needsCheck = neededSources(end).length > 0;
    return {
      page,
      books: bookstore.books.slice(end - pageSize, end),
      catalogBooks: catalog?.books.slice(end - pageSize, end) ?? [],
      hasNext: !needsCheck && sources.some(({ books }) => books.length > end),
      needsCheck,
      failed: false,
    };
  };

  const append = (source: Source, response: ProviderSearchResult) => {
    const isBookstore = source.name === 'bookstore';
    const books = isBookstore ? response.items : (response.catalogItems ?? []);
    for (const book of books) {
      const key = book.isbn.trim();
      if (
        !key ||
        source.seen.has(key) ||
        (isBookstore && !isValidIsbn13(key))
      ) {
        continue;
      }
      source.seen.add(key);
      source.books.push(book);
    }
    const rawTotal = isBookstore
      ? response.totalResults
      : (response.catalogTotalResults ?? 0);
    // Windows can be cached at different times. A short or empty window cannot
    // rule out results at later offsets already reported by the source.
    source.rawTotal = Math.max(source.rawTotal, rawTotal);
    source.exhausted = source.nextWindow * windowSize >= source.rawTotal;
    source.nextWindow += 1;
  };

  const loadPage = async (
    page: number,
    searchSignal: AbortSignal
  ): Promise<BookSearchPage> => {
    const signal = AbortSignal.any([
      searchSignal,
      AbortSignal.timeout(SEARCH_TIMEOUT_MS),
    ]);
    const failed = new Set<BookSearchSource>();
    for (let attempt = 0; attempt < MAX_WINDOWS_PER_ACTION; attempt += 1) {
      const needed = neededSources(page * pageSize).filter(
        ({ name }) => !failed.has(name)
      );
      if (needed.length === 0) break;
      const nextWindow = Math.min(...needed.map((source) => source.nextWindow));
      const batch = needed.filter((source) => source.nextWindow === nextWindow);
      try {
        const response = await fetchWindow({
          page: nextWindow,
          maxResults: windowSize,
          scope: batch.length === 2 ? 'both' : batch[0].name,
          signal,
        });
        signal.throwIfAborted();
        for (const source of batch) {
          if (response.failedSources?.includes(source.name)) {
            failed.add(source.name);
          } else {
            append(source, response);
          }
        }
      } catch {
        searchSignal.throwIfAborted();
        for (const { name } of batch) failed.add(name);
      }
      if (signal.aborted) break;
    }
    return {
      ...readPage(page),
      failed: failed.size > 0,
    };
  };

  return { readPage, loadPage };
};

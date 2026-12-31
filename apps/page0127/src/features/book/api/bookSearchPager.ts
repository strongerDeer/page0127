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

type PagerOptions = {
  mergeCatalog?: boolean;
  excludeIsbns?: ReadonlySet<string>;
  lookAhead?: boolean;
};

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
  includeCatalog: boolean,
  { mergeCatalog = false, excludeIsbns, lookAhead = true }: PagerOptions = {}
) => {
  const merged = mergeCatalog && includeCatalog;
  // In the combined picker, keep the storefront-before-catalog order of each
  // original window while filling a single list.
  const windowSize = merged ? pageSize : pageSize + 5;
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
  const buffered = new Map<BookSearchSource, ProviderBook[]>();
  const mergedBooks: ProviderBook[] = [];
  const mergedIsbns = new Set<string>();
  let mergeWindow = 1;

  const neededSources = (end: number) => {
    if (merged) {
      if (mergedBooks.length >= end + Number(lookAhead)) return [];
      return sources.filter(
        ({ exhausted, nextWindow }) => !exhausted && nextWindow === mergeWindow
      );
    }
    const hasLookahead = sources.some(({ books }) => books.length > end);
    return sources.filter(
      ({ books, exhausted }) =>
        !exhausted && books.length < end + Number(lookAhead && !hasLookahead)
    );
  };

  const readPage = (page: number): BookSearchPage => {
    const end = pageSize * page;
    const needsCheck = neededSources(end).length > 0;
    const books = merged ? mergedBooks : bookstore.books;
    const catalogBooks = merged ? [] : (catalog?.books ?? []);
    return {
      page,
      books: books.slice(end - pageSize, end),
      catalogBooks: catalogBooks.slice(end - pageSize, end),
      hasNext:
        lookAhead &&
        !needsCheck &&
        (books.length > end || catalogBooks.length > end),
      needsCheck,
      failed: false,
    };
  };

  const mergeReadyWindow = () => {
    // Keep successful responses while the other source retries the same window.
    // The next window waits until ordering in this one is settled.
    if (
      buffered.size === 0 ||
      sources.some(
        ({ exhausted, nextWindow }) => !exhausted && nextWindow === mergeWindow
      )
    )
      return;

    for (const { name } of sources) {
      for (const book of buffered.get(name) ?? []) {
        const key = book.isbn.trim();
        if (mergedIsbns.has(key)) continue;
        mergedIsbns.add(key);
        mergedBooks.push(book);
      }
    }
    buffered.clear();
    mergeWindow += 1;
  };

  const append = (source: Source, response: ProviderSearchResult) => {
    const isBookstore = source.name === 'bookstore';
    const books = isBookstore ? response.items : (response.catalogItems ?? []);
    const accepted: ProviderBook[] = [];
    for (const book of books) {
      const key = book.isbn.trim();
      if (
        !key ||
        source.seen.has(key) ||
        excludeIsbns?.has(key) ||
        (isBookstore && !isValidIsbn13(key))
      ) {
        continue;
      }
      source.seen.add(key);
      accepted.push(book);
    }
    if (merged) buffered.set(source.name, accepted);
    else source.books.push(...accepted);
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
        if (merged) mergeReadyWindow();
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

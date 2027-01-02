'use client';

import { useCallback, useRef, useState } from 'react';

import { getBookDetail, searchBooks } from '@/shared/api/book';
import { trackEvent } from '@/shared/lib/analytics/trackEvent';

import { parseIsbn } from '@/features/book/lib/parseIsbn';

import { createBookSearchPager } from './bookSearchPager';

import type { BookSearchPage } from './bookSearchPager';

type SearchSession = {
  query: string;
  controller: AbortController;
  pager: ReturnType<typeof createBookSearchPager>;
  page: BookSearchPage | null;
  pending: boolean;
  tracked: boolean;
  failureReported: boolean;
};

const initialPage: BookSearchPage = {
  page: 1,
  books: [],
  catalogBooks: [],
  hasNext: false,
  needsCheck: false,
  failed: false,
};

export const useBookSearch = ({
  pageSize = 10,
  includeCatalog = true,
  mergeCatalog = false,
  lookupIsbn = true,
  allowManualDetail = true,
  reportSearch = true,
  searchLocation = 'book_add',
} = {}) => {
  const [state, setState] = useState({
    ...initialPage,
    resultQuery: '',
    isLoading: false,
  });
  const active = useRef<SearchSession | null>(null);

  const finish = useCallback(
    (session: SearchSession, result: BookSearchPage) => {
      if (active.current !== session) return;
      session.pending = false;
      session.page = result;
      // 일부 공급처 실패도 0권과 다르다. 재시도 성공은 별도 정상 결과로 센다.
      if (reportSearch && result.failed && !session.failureReported) {
        session.failureReported = true;
        trackEvent('book_search_failed', { location: searchLocation });
      }
      if (
        reportSearch &&
        !session.tracked &&
        !result.failed &&
        (!result.needsCheck ||
          result.books.length ||
          result.catalogBooks.length)
      ) {
        session.tracked = true;
        const hasResults = result.books.length + result.catalogBooks.length > 0;
        trackEvent('book_search', {
          has_results: hasResults,
          location: searchLocation,
        });
        if (!hasResults)
          trackEvent('book_search_empty', { location: searchLocation });
      }
      setState({ ...result, resultQuery: session.query, isLoading: false });
    },
    [reportSearch, searchLocation]
  );

  const load = useCallback(
    async (session: SearchSession, page: number, checkMore = false) => {
      if (session.pending) return;
      const known = session.pager.readPage(page);
      if (!checkMore || !known.needsCheck) {
        finish(session, known);
        return;
      }

      session.pending = true;
      setState((previous) => ({ ...previous, isLoading: true, failed: false }));
      try {
        finish(
          session,
          await session.pager.loadPage(page, session.controller.signal)
        );
      } catch (error) {
        if (session.controller.signal.aborted) return;
        console.error(error);
        finish(session, { ...session.pager.readPage(page), failed: true });
      }
    },
    [finish]
  );

  const search = useCallback(
    async (value: string) => {
      const query = value.trim();
      if (!query) return;

      const previous = active.current;
      if (previous?.query === query) {
        if (previous.pending) return;
        if (previous.page?.page !== 1) return load(previous, 1);
        if (previous.page.needsCheck) return load(previous, 1, true);
        return;
      }

      previous?.controller.abort();
      const session: SearchSession = {
        query,
        controller: new AbortController(),
        pager: createBookSearchPager(
          (options) =>
            searchBooks(query, { ...options, includeCatalog: mergeCatalog }),
          pageSize,
          includeCatalog,
          { mergeCatalog }
        ),
        page: null,
        pending: true,
        tracked: false,
        failureReported: false,
      };
      active.current = session;
      setState((previous) => ({ ...previous, isLoading: true, failed: false }));

      const isbn = lookupIsbn ? parseIsbn(query) : null;
      const book = isbn
        ? await getBookDetail(isbn, session.controller.signal).catch(() => null)
        : null;
      if (active.current !== session) return;
      session.pending = false;
      if (book && (allowManualDetail || book.source !== 'manual')) {
        finish(session, { ...initialPage, books: [book] });
        return;
      }
      await load(session, 1, true);
    },
    [
      allowManualDetail,
      finish,
      includeCatalog,
      load,
      lookupIsbn,
      mergeCatalog,
      pageSize,
    ]
  );

  const goToPage = useCallback(
    (page: number) => {
      const session = active.current;
      const current = session?.page;
      if (!session || !current) return;
      if (page === current.page - 1 && page >= 1) {
        return load(session, page);
      }
      if (page === current.page + 1 && current.hasNext) {
        return load(session, page, true);
      }
    },
    [load]
  );

  const checkMore = useCallback(() => {
    const session = active.current;
    if (session?.page?.needsCheck) {
      return load(session, session.page.page, true);
    }
  }, [load]);

  const resetSearch = useCallback(() => {
    active.current?.controller.abort();
    active.current = null;
    setState({ ...initialPage, resultQuery: '', isLoading: false });
  }, []);

  return {
    books: state.books,
    catalogBooks: state.catalogBooks,
    isLoading: state.isLoading,
    error: state.failed ? '검색 결과를 모두 확인하지 못했어요.' : null,
    currentPage: state.page,
    hasNext: state.hasNext,
    needsCheck: state.needsCheck,
    resultQuery: state.resultQuery,
    search,
    goToPage,
    checkMore,
    resetSearch,
  };
};

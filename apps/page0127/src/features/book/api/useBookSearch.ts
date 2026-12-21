'use client';

import { useCallback, useReducer, useRef } from 'react';

import { getBookDetail, searchBooks } from '@/shared/api/book';
import { trackEvent } from '@/shared/lib/analytics/trackEvent';

import { parseIsbn } from '@/features/book/lib/parseIsbn';

import type { ProviderBook } from '@/entities/book';

// ─── State 타입 정의 ───────────────────────────────────────────────
// 검색과 관련된 모든 상태를 하나의 객체로 관리
// useReducer를 쓰는 핵심 이유:
//   search() 호출 한 번에 6개 상태가 동시에 바뀜
//   → useState 6개라면 렌더링이 여러 번 트리거될 수 있음
//   → reducer로 묶으면 dispatch 한 번에 원자적(atomic)으로 갱신
type SearchState = {
  catalogBooks: ProviderBook[];
  books: ProviderBook[];
  isLoading: boolean;
  error: string | null;
  currentPage: number;
  totalResults: number;
  currentQuery: string;
  resultQuery: string;
};

// ─── Action 타입 정의 ──────────────────────────────────────────────
// 어떤 "사건"이 발생했는지 명시적으로 표현
// SEARCH_START  → 검색 시작 (loading ON, 이전 에러 초기화)
// SEARCH_SUCCESS → 검색 성공 (결과·페이지 저장, loading OFF)
// SEARCH_ERROR  → 검색 실패 (에러 저장, loading OFF — 결과·페이지는 직전 성공 그대로)
type SearchAction =
  | { type: 'SEARCH_START'; query: string }
  | {
      type: 'SEARCH_SUCCESS';
      page: number;
      books: ProviderBook[];
      totalResults: number;
      catalogBooks?: ProviderBook[];
    }
  | { type: 'SEARCH_ERROR' };

// ─── 초기 상태 ────────────────────────────────────────────────────
const initialState: SearchState = {
  books: [],
  catalogBooks: [],
  isLoading: false,
  error: null,
  currentPage: 1,
  totalResults: 0,
  currentQuery: '',
  resultQuery: '',
};

// ─── Reducer 함수 ─────────────────────────────────────────────────
// (현재 상태, 액션) → 다음 상태
// switch로 액션 종류별 상태 변화를 명확하게 표현
function searchReducer(state: SearchState, action: SearchAction): SearchState {
  switch (action.type) {
    case 'SEARCH_START':
      return {
        ...state,
        isLoading: true,
        error: null,
        currentQuery: action.query,
        // currentPage 는 여기서 바꾸지 않는다. 요청이 실패하면 화면에는 직전 페이지
        // 결과가 남는데, 페이지 번호만 먼저 넘어가 있으면 "2페이지인데 1페이지 내용"이
        // 된다(2026-11-20 실제로 겪은 버그). 결과가 도착한 순간에 결과와 함께 바꾼다.
      };
    case 'SEARCH_SUCCESS':
      return {
        ...state,
        isLoading: false,
        books: action.books,
        currentPage: action.page,
        resultQuery: state.currentQuery,
        catalogBooks: action.catalogBooks ?? [],
        totalResults: action.totalResults,
      };
    case 'SEARCH_ERROR':
      return {
        ...state,
        isLoading: false,
        error: '검색 결과를 불러오지 못했어요. 잠시 후 다시 시도해 주세요.',
      };
    default:
      return state;
  }
}

/**
 * 도서 검색 Custom Hook
 *
 * 학습 포인트:
 * - useReducer로 비동기 요청 상태(loading/error/data) 관리
 * - 6개의 useState → 1개의 useReducer로 원자적 상태 갱신
 * - 각 액션(SEARCH_START/SUCCESS/ERROR)이 상태 전환을 명확하게 표현
 */
export const useBookSearch = () => {
  const [state, dispatch] = useReducer(searchReducer, initialState);

  const ITEMS_PER_PAGE = 10;

  // 마지막으로 시작한 요청의 번호. 입력창을 검색 중에도 열어두면서
  // (disabled 를 걸면 브라우저가 포커스를 뺏는다 — BookSearchInput 주석 참조)
  // 요청이 여러 개 겹칠 수 있게 됐다. 먼저 보낸 요청이 늦게 도착하면
  // 최신 검색어의 결과를 덮어써 버리므로, 마지막 요청의 응답만 반영한다.
  const requestIdRef = useRef(0);

  // useCallback으로 함수를 메모이제이션 → 매 렌더마다 새 함수가 생기는 것을 방지
  // (BookSearchInput의 useEffect가 onSearch를 의존성으로 참조하는데,
  //  참조가 매번 바뀌면 effect가 계속 재실행 → 무한 루프로 이어짐)
  const search = useCallback(async (query: string, page = 1) => {
    // 빈 검색어로 도서 검색 API 를 때리지 않기 위한 방어선. 호출처(BookSearchInput)가
    // 모두 trim 검사를 하고 있어 실제로 도달하지 않지만, 그 계약을 여기서도 지킨다.
    //
    // 결과 목록은 일부러 지우지 않는다 — 검색어를 다 지우는 건 "결과를 버리겠다"가
    // 아니라 "다시 치겠다"의 중간 단계라, 그때마다 목록이 사라지면 목록 → 빈 화면 →
    // 로딩 → 새 목록으로 화면이 두 번 요동친다. 결과가 페이지 본문인 검색 UI
    // (구글·YES24 등)는 입력창을 비워도 이전 결과를 유지한다.
    if (!query.trim()) return;

    const requestId = (requestIdRef.current += 1);

    // 검색 시작: loading ON, 쿼리/페이지 저장
    dispatch({ type: 'SEARCH_START', query });

    try {
      // ISBN(바코드 리더기·숫자 입력)이면 제목 검색 대신 상세 조회로 그 한 권을 바로 띄운다.
      // 공급자에 상세가 없거나(null) 조회가 실패하면 아래 일반 검색으로 한 번 더 찾아본다.
      const isbn = page === 1 ? parseIsbn(query) : null;
      if (isbn) {
        const book = await getBookDetail(isbn).catch(() => null);
        if (requestId !== requestIdRef.current) return;
        if (book) {
          dispatch({
            type: 'SEARCH_SUCCESS',
            books: [book],
            totalResults: 1,
            page,
          });
          return;
        }
      }

      const response = await searchBooks(query, {
        page,
        maxResults: ITEMS_PER_PAGE,
      });
      if (requestId !== requestIdRef.current) return; // 뒤늦게 온 옛 응답 — 버린다
      // 첫 쪽만 센다(쪽 넘김은 같은 검색). 검색어는 보내지 않는다 — 찾았는지만.
      // 입력이 멈출 때마다 자동 검색이라 횟수는 "입력 묶음" 수에 가깝다
      if (page === 1) {
        trackEvent('book_search', {
          has_results:
            response.items.length + (response.catalogItems?.length ?? 0) > 0,
        });
      }

      // 검색 성공: 결과 저장, loading OFF
      // items 는 ISBN 없는 항목(세트 상품 등)이 걸러진 뒤라 totalResults 보다 적을 수 있다
      dispatch({
        type: 'SEARCH_SUCCESS',
        page,
        books: response.items,
        catalogBooks: response.catalogItems ?? [],
        totalResults: Math.max(
          response.totalResults,
          response.catalogTotalResults ?? 0
        ),
      });
    } catch (err) {
      if (requestId !== requestIdRef.current) return;
      // 검색 실패: 에러 저장, loading OFF
      dispatch({ type: 'SEARCH_ERROR' });
      console.error(err);
    }
  }, []);

  const goToPage = useCallback(
    (page: number) => {
      if (state.currentQuery) {
        search(state.currentQuery, page);
      }
    },
    [state.currentQuery, search]
  );

  // state를 풀어서 반환 → 기존 사용처(BookSearchInput 등) 변경 없음
  return {
    books: state.books,
    catalogBooks: state.catalogBooks,
    isLoading: state.isLoading,
    error: state.error,
    currentPage: state.currentPage,
    totalResults: state.totalResults,
    resultQuery: state.resultQuery,
    itemsPerPage: ITEMS_PER_PAGE,
    search,
    goToPage,
  };
};

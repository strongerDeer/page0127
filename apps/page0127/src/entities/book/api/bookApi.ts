import { API_ENDPOINTS } from '@/shared/config/endpoints';
import { markLibraryChanged } from '@/shared/lib/libraryRevision';

import type { Book, BookCompletionNotes, BookInput, BookStats } from '../types';

/**
 * 책 관련 API 함수 모음
 *
 * 학습 포인트:
 * - RESTful API 패턴: GET, POST, PATCH, DELETE
 * - TypeScript 제네릭으로 타입 안전성 보장
 * - response.data로 실제 데이터만 반환
 */
export const bookApi = {
  /**
   * C: 생성
   * POST /api/books
   */
  createBook: async (bookData: BookInput): Promise<Book> => {
    const { apiClient } = await import('@/shared/api/client');
    const response = await apiClient.post<Book>(
      API_ENDPOINTS.books.create,
      bookData
    );
    markLibraryChanged();
    return response.data;
  },

  savePreviewBook: async (bookData: BookInput) => {
    const { apiClient } = await import('@/shared/api/client');
    const response = await apiClient.post<Book>(
      API_ENDPOINTS.books.create,
      bookData,
      { params: { saveOnce: '1' } }
    );
    if (response.status === 201) markLibraryChanged();
    return { book: response.data, changed: response.status === 201 };
  },

  /**
   * R: 목록 조회
   * GET /api/books?status=reading&sortBy=created_at&order=desc
   */
  getBooks: async (
    status?: string,
    sortBy?: string,
    order?: 'asc' | 'desc'
  ): Promise<Book[]> => {
    const params: Record<string, string> = {};
    if (status) params.status = status;
    if (sortBy) params.sortBy = sortBy;
    if (order) params.order = order;

    const { apiClient } = await import('@/shared/api/client');
    const response = await apiClient.get<Book[]>(API_ENDPOINTS.books.list, {
      params,
    });
    return response.data;
  },

  /**
   * R: 이미 담아 둔 책인지 확인 (중복 등록 체크용)
   * GET /api/books?isbn=9788...&providerItemId=13137546
   *
   * 상품번호를 함께 보내는 이유: `books.isbn` 은 ISBN13 이 아닐 수 있다(ISBN10·K코드가
   * 섞여 있다). isbn 만으로 찾으면 K코드로 담아 둔 책을 못 알아보고 쌍둥이 행이 생긴다.
   */
  getBookByISBN: async (
    isbn: string,
    providerItemId?: string | null
  ): Promise<Book[]> => {
    const { apiClient } = await import('@/shared/api/client');
    const response = await apiClient.get<Book[]>(API_ENDPOINTS.books.list, {
      params: providerItemId ? { isbn, providerItemId } : { isbn },
    });
    return response.data;
  },

  /**
   * R: 보이는 책들 중 이미 서재에 있는 것의 isbn·상품번호 (검색 결과 "서재에 있음" 표시)
   * POST /api/books/owned
   */
  getOwnedKeys: async (
    books: { isbn: string; providerItemId?: string | null }[]
  ): Promise<string[]> => {
    const { apiClient } = await import('@/shared/api/client');
    const response = await apiClient.post<{ owned: string[] }>(
      API_ENDPOINTS.books.owned,
      { books }
    );
    return response.data.owned;
  },

  /**
   * R: 직접 등록한 내 책 (같은 책을 또 직접 등록하려는지 확인용)
   * GET /api/books?source=manual
   */
  getManualBooks: async (): Promise<Book[]> => {
    const { apiClient } = await import('@/shared/api/client');
    const response = await apiClient.get<Book[]>(API_ENDPOINTS.books.list, {
      params: { source: 'manual' },
    });
    return response.data;
  },

  /**
   * R: 상세 조회
   * GET /api/books/:id
   */
  getBookById: async (id: string): Promise<Book> => {
    const { apiClient } = await import('@/shared/api/client');
    const response = await apiClient.get<Book>(API_ENDPOINTS.books.detail(id));
    return response.data;
  },

  /**
   * U: 수정
   * PATCH /api/books/:id
   */
  updateBook: async (
    id: string,
    updates: Partial<BookInput>
  ): Promise<Book> => {
    const { apiClient } = await import('@/shared/api/client');
    const response = await apiClient.patch<Book>(
      API_ENDPOINTS.books.update(id),
      updates
    );
    if (Object.keys(updates).some((field) => field !== 'spine_image'))
      markLibraryChanged();
    return response.data;
  },

  completeReadingToday: async (
    id: string,
    notes: BookCompletionNotes
  ): Promise<Book> => {
    const { apiClient } = await import('@/shared/api/client');
    const response = await apiClient.patch<Book>(
      API_ENDPOINTS.books.update(id),
      { status: 'completed', ...notes },
      { params: { complete: 'today' } }
    );
    markLibraryChanged();
    return response.data;
  },

  /**
   * D: 삭제
   * DELETE /api/books/:id
   */
  deleteBook: async (id: string): Promise<void> => {
    const { apiClient } = await import('@/shared/api/client');
    await apiClient.delete(API_ENDPOINTS.books.delete(id));
    markLibraryChanged();
  },

  removeFromWishlist: async (isbn: string): Promise<void> => {
    const { apiClient } = await import('@/shared/api/client');
    await apiClient.delete(API_ENDPOINTS.books.wishlist(isbn));
    markLibraryChanged();
  },

  /**
   * 통계 조회
   * GET /api/books/stats
   */
  getBookStats: async (): Promise<BookStats> => {
    const { apiClient } = await import('@/shared/api/client');
    const response = await apiClient.get<BookStats>(API_ENDPOINTS.books.stats);
    return response.data;
  },

  /**
   * 책 좋아요 토글
   * POST /api/books/like
   */
  toggleLike: async (bookId: string): Promise<{ liked: boolean }> => {
    const { apiClient } = await import('@/shared/api/client');
    const response = await apiClient.post<{ liked: boolean }>(
      API_ENDPOINTS.books.like,
      { bookId }
    );
    return response.data;
  },
};

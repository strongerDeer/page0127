import type { GlobalBook } from '@/entities/book';

// 'use client' 가 없는 파일에 둔다 — 서버 컴포넌트(BookReviewWriteCta)도 부른다.
// 'use client' 파일(AddToLibraryButton)의 함수를 서버에서 부르면 문자열이 아니라 클라이언트
// 참조가 와서 "Attempted to call toRecordBookPath() from the server" 로 깨진다(#661 와 같은 사고).
/**
 * 읽은 책 기록 화면 주소 — 도서 추가에서 검색을 건너뛰고 이 책의 등록 폼을 바로 연다.
 *
 * title 은 상세 조회가 실패했을 때(직접 등록 책처럼 서점에 없는 책) 검색창을 채우는 데 쓴다.
 * 비로그인이면 미들웨어가 로그인으로 보내면서 이 주소를 redirect 로 남기므로,
 * 로그인 뒤 같은 등록 폼으로 돌아온다.
 */
export const toRecordBookPath = (
  book: Pick<GlobalBook, 'isbn' | 'title'> & Partial<Pick<GlobalBook, 'id'>>
) => {
  const params = new URLSearchParams({ isbn: book.isbn, title: book.title });
  if (book.id) params.set('fromBook', book.id);
  return `/books/add?${params}`;
};

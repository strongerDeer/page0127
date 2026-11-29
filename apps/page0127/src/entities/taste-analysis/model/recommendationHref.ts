/**
 * 추천 책의 "보러 가기" 주소 — 오늘의 문장(sentenceBookHref)과 같은 규칙이다.
 *
 * 1. 우리 도서 정보에 있는 책 → 도서 정보 화면(읽은 사람·코멘트를 볼 수 있다)
 * 2. 없지만 ISBN 이 있다 → 담기 화면(`/books/add?isbn=&title=`, 검색을 건너뛰고 그 책의 폼이 열린다)
 * 3. ISBN 도 없다 → 링크 없음
 *
 * 추천은 서점(YES24) 대조를 통과한 책이라 2번에서도 담기 화면이 책을 찾는다.
 */
export const recommendationBookHref = (
  book: { isbn: string | null; title: string },
  bookInfoId: string | null
): string | null => {
  if (bookInfoId) return `/books/info/${bookInfoId}`;
  if (!book.isbn) return null;
  const params = new URLSearchParams({ isbn: book.isbn, title: book.title });
  return `/books/add?${params}`;
};

import type { ProviderBook } from '@/entities/book';

// 같은 탭의 통합 검색에서 고른 결과를 등록 화면까지 넘긴다.
// 새로고침이나 링크로 직접 방문하면 주소의 ISBN으로 조회한다.
let selection: ProviderBook | undefined;

export const rememberBookstoreSelection = (book: ProviderBook) => {
  selection = book;
};

export const getBookstoreSelection = (isbn: string, title: string | null) =>
  selection?.isbn === isbn && selection.title === title ? selection : undefined;

import { NotFoundView } from '@/widgets/not-found';

/**
 * 책 관련 404 페이지
 *
 * 학습 포인트:
 * - 특정 라우트 세그먼트의 404 처리 — 상위 not-found.tsx 보다 가까워서 먼저 쓰인다
 * - 그룹 레이아웃 안에서 그려지므로 GNB·푸터는 이미 있다(루트 not-found 와 다른 점)
 *
 * 범위: /books 경로의 404
 */
const BookNotFound = () => (
  <NotFoundView
    title='이 책은 책장에 없어요'
    description='삭제됐거나 아직 등록되지 않은 책이에요. 내 서재로 돌아가거나 다른 책을 찾아보세요.'
    actions={[
      { href: '/books', label: '내 서재로' },
      { href: '/books/all', label: '전체 도서 구경하기' },
    ]}
  />
);

export default BookNotFound;

import type { Book } from '@/entities/book';

/**
 * 책 정보 페이지 맨 위 "OO님의 기록" 카드에 쓰는 값 — /api/books/info/[isbn]/owner 응답.
 *
 * 서재에서 책을 눌러 들어온 방문자(?from=아이디&rec=기록id)에게만 그린다(2026-12-09 HJ D안).
 * 공개 기록(is_public)에 이미 보이던 것만 담는다. 모은 문장은 공식 서재(/page0127)일 때만 채운다 —
 * 다른 사람의 문장, 그리고 메모(공식 서재 포함)는 "나만 보는 글"이라 그대로 본인만(2026-12-09 HJ).
 */
export type BookInfoOwner = {
  username: string;
  displayName: string;
  photoUrl: string | null;
  /** 이 기록 페이지 — "기록 전체 보기" 링크 */
  recordId: string;
  status: Book['status'];
  rating: number | null;
  isLifeBook: boolean;
  oneLineReview: string | null;
  /** 완독일 또는 완독 연도 */
  completedWhen: string | null;
  startDate: string | null;
  readingDays: number | null;
  /** 공식 서재일 때만 채운다. 아니면 빈 배열 */
  quotes: { id: string; text: string; page: number | null }[];
};

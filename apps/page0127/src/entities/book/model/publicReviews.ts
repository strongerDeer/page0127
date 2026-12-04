import { isRated } from './rating';

/** books 에서 받아 오는 공개 한 줄평 행 — updated_at 내림차순(최근 기록 먼저)으로 들어온다고 가정 */
export type PublicReviewRow = {
  user_id: string;
  one_line_review: string | null;
  rating: number | null;
  status: string;
  completed_date: string | null;
};

/**
 * 책 상세 "읽은 사람의 한 줄" 한 칸. 이름·얼굴·user_id 는 담지 않는다 —
 * 캐시된 공개 페이지라 누가 보는지 모르고, 낯선 리더는 얼굴 없이 숫자·글로만 보인다는 규칙을 지킨다.
 */
export type PublicReview = {
  review: string;
  /** 1~5. 0(평가 안 함)·null 은 null */
  rating: number | null;
  /** 완독한 해. 읽는 중이거나 날짜가 없으면 null */
  completedYear: number | null;
  /** 이 리더가 공개로 완독한 횟수 — 2 이상이면 "2회독" */
  readCount: number;
};

/**
 * 공개 기록 행 → 사람당 한 줄평 하나.
 *
 * - 같은 사람이 회독하며 한 줄평을 여러 번 남겼으면 가장 최근 것만 — 한 사람이 목록을 채우지 않게
 * - 공백뿐인 한 줄평은 버린다
 * - 별점·완독 해는 그 한 줄평이 달린 기록의 것
 */
export const pickPublicReviews = (rows: PublicReviewRow[]): PublicReview[] => {
  const completedByUser = new Map<string, number>();
  for (const row of rows) {
    if (row.status === 'completed') {
      completedByUser.set(
        row.user_id,
        (completedByUser.get(row.user_id) ?? 0) + 1
      );
    }
  }

  const seen = new Set<string>();
  const reviews: PublicReview[] = [];
  for (const row of rows) {
    const review = row.one_line_review?.trim();
    if (!review || seen.has(row.user_id)) continue;
    seen.add(row.user_id);

    const year =
      row.status === 'completed' && row.completed_date
        ? Number(row.completed_date.slice(0, 4))
        : NaN;
    reviews.push({
      review,
      rating: isRated(row.rating) ? row.rating : null,
      completedYear: Number.isFinite(year) ? year : null,
      readCount: completedByUser.get(row.user_id) ?? 0,
    });
  }
  return reviews;
};

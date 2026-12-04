import { isRated, summarizeRatings } from './rating';

/** 책 정보 통계에 쓰는 완독 행 — updated_at 내림차순(최근 기록 먼저)으로 들어온다고 가정 */
export type CompletedBookRow = {
  user_id: string;
  rating: number | null;
};

export type BookStats = {
  /** 이 책을 완독한 사람 수 — 회독해도 한 사람은 1명 */
  completedCount: number;
  avgRating: number;
  ratingCount: number;
  /** 별점 분포 — [1점, 2점, 3점, 4점, 5점] 사람 수. 평균과 같은 모집단(사람당 최근 별점) */
  ratingDistribution: [number, number, number, number, number];
};

/**
 * 책 정보 페이지 "★ 4.0 / 5 (2) · N명이 완독"을 사람 단위로 센다.
 *
 * 왜 행 수가 아니라 사람 수인가(2026-12-04):
 * 회독하면 한 사람이 완독 행을 여러 개 가진다. 행을 그대로 세면 바로 옆
 * "이 책을 읽은 리더 1명"(사람 수, pickBookReaders)과 어긋나 "리더 1명 · 2명이 완독"이 된다.
 *
 * 별점도 같은 이유로 사람당 하나 — 그 사람의 가장 최근 완독 기록 중 별점(1~5)이 있는 것.
 * 두 번 읽고 두 번 별점을 준 사람의 의견이 평균에 두 배로 들어가지 않게 한다.
 */
export const summarizeBookStats = (rows: CompletedBookRow[]): BookStats => {
  const readers = new Set<string>();
  // Map 은 처음 넣은 값을 지킨다 → 최근 기록이 먼저 들어오므로 그 사람의 최근 별점이 남는다
  const ratingByUser = new Map<string, number>();

  for (const { user_id, rating } of rows) {
    readers.add(user_id);
    // 0("평가 안 함")은 별점이 아니다 — 그보다 앞선 회독의 별점이 있으면 그걸 쓴다
    if (isRated(rating) && !ratingByUser.has(user_id)) {
      ratingByUser.set(user_id, rating);
    }
  }

  const { average, ratedCount } = summarizeRatings([...ratingByUser.values()]);

  const ratingDistribution: BookStats['ratingDistribution'] = [0, 0, 0, 0, 0];
  for (const rating of ratingByUser.values()) {
    const index = Math.round(rating) - 1;
    if (index >= 0 && index < ratingDistribution.length) {
      ratingDistribution[index] += 1;
    }
  }

  return {
    completedCount: readers.size,
    avgRating: average,
    ratingCount: ratedCount,
    ratingDistribution,
  };
};

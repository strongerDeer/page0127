import { computeBadges } from './badges';

import type { Badge, BadgeInput } from './badges';
import type { Book } from '@/entities/book';

type SealInput = Pick<BadgeInput, 'readingGoal'> & {
  publicBooks: Book[];
  /** 서버에서만 다루는 원본 — 이 함수의 결과에는 담기지 않는다 */
  privateBooks: Book[];
};

/**
 * 비공개 책 덕분에 받은 배지를 방문자용으로 "봉인"한다 (HJ A안, 2026-12-27).
 *
 * 공개 책만으로 계산한 결과와 비교해, 비공개 책이 있어야만 받거나 단계가 오르는 배지만 고른다.
 * - 고른 배지는 단계와 받은 날짜만 남기고 책·진행 권수를 지운다. 책 한 권만 가리면
 *   같이 집계된 공개 책으로 작가나 시리즈를 짐작할 수 있어 근거 목록도 만들지 않는다.
 * - 나머지는 방문자 브라우저가 공개 책으로 계산한 결과를 그대로 쓴다.
 */
export const sealBadges = ({
  publicBooks,
  privateBooks,
  readingGoal,
}: SealInput): Badge[] => {
  if (privateBooks.length === 0) return [];
  // 방문·빙고처럼 책과 무관한 배지는 양쪽이 같아 고르지 않는다
  const base = { readingGoal, firstTasteAnalysisAt: null };
  const open = new Map(
    computeBadges({ ...base, books: publicBooks }).map((badge) => [
      badge.id,
      badge,
    ])
  );
  return computeBadges({ ...base, books: [...publicBooks, ...privateBooks] })
    .filter((badge) => badge.earned && badge.level > open.get(badge.id)!.level)
    .map((badge) => ({
      ...badge,
      book: null,
      progress: null,
      stages: badge.stages?.map((stage) => ({ ...stage, book: null })),
      sealed: true,
    }));
};

/** 공개 책으로 계산한 배지 중 봉인된 것만 바꿔 넣는다 */
export const applySealedBadges = (
  badges: Badge[],
  sealedBadges: Badge[] = []
): Badge[] => {
  if (sealedBadges.length === 0) return badges;
  const sealed = new Map(sealedBadges.map((badge) => [badge.id, badge]));
  return badges.map((badge) => sealed.get(badge.id) ?? badge);
};

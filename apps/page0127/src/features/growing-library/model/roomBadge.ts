import { badgePresentation } from '@/features/badge/model/badgePresentation';
import { badgeLevels, computeBadges } from '@/features/badge/model/badges';
import { applySealedBadges } from '@/features/badge/model/sealedBadges';

import type { Badge, BadgeInput } from '@/features/badge/model/badges';

/** 주인이면 비공개 책까지, 방문자면 공개 책만 넘기고 봉인된 배지를 함께 준다 */
export const recentRoomBadges = (
  input: BadgeInput,
  sealedBadges?: Badge[]
): Badge[] =>
  applySealedBadges(computeBadges(input), sealedBadges)
    .filter((badge) => badge.earned)
    .sort((a, b) => (b.earnedAt ?? '').localeCompare(a.earnedAt ?? ''))
    .slice(0, 9)
    .map(({ id, kind, name, description, earnedAt, book, level }) => ({
      id,
      kind,
      name,
      description,
      earnedAt,
      book,
      level,
      earned: true,
      progress: null,
    }));

// 저장 시 공개 여부를 다시 대조하는 책만 근거로 쓴다. 누적 회독 수와
// 빙고 달성 이력에는 비공개 기록이 섞일 수 있으므로 사용하지 않는다.
export const exportRoomBadges = (input: BadgeInput): Badge[] =>
  recentRoomBadges({
    ...input,
    books: input.books
      .filter((book) => book.is_public === true && book.status === 'completed')
      .map((book) => ({ ...book, read_count: 1 })),
    activity: input.activity && {
      ...input.activity,
      firstBingoOn: null,
      bingoMilestones: [],
    },
  }).map((badge) => ({ ...badge, book: null }));

export const roomBadgeReason = (badge: Badge) => {
  const { levelValue } = badgePresentation(badge);
  const targets = badgeLevels(badge.id).join('·');
  return levelValue === null
    ? badge.description
    : badge.description.replace(targets, String(levelValue));
};

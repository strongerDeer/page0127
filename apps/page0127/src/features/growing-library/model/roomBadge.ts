import { badgePresentation } from '@/features/badge/model/badgePresentation';
import { badgeLevels, computeBadges } from '@/features/badge/model/badges';

import type { Badge, BadgeInput } from '@/features/badge/model/badges';

export const recentRoomBadges = (input: BadgeInput): Badge[] =>
  computeBadges({
    ...input,
    books: input.books.filter((book) => book.is_public),
  })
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

export const roomBadgeReason = (badge: Badge) => {
  const { levelValue } = badgePresentation(badge);
  const targets = badgeLevels(badge.id).join('·');
  return levelValue === null
    ? badge.description
    : badge.description.replace(targets, String(levelValue));
};

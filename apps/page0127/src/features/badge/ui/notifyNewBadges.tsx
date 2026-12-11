import { toast } from 'sonner';

import { apiClient } from '@/shared/api/client';
import { API_ENDPOINTS } from '@/shared/config/endpoints';
import { trackEvent } from '@/shared/lib/analytics/trackEvent';

import { badgePresentation } from '../model/badgePresentation';
import { BadgeMedal } from './BadgeMedal';

import type { Badge } from '../model/badges';

import styles from './BadgeToast.module.css';

type NewBadgesResponse = { username: string | null; badges: Badge[] };

/**
 * 완독을 저장한 직후 새로 받은 뱃지가 있으면 축하 토스트를 띄운다. 서재에서는 책을 꽂은 뒤 호출한다.
 *
 * 저장 흐름을 막지 않도록 기다리지 않고 부른다. 실패해도 조용히 넘어간다 —
 * 뱃지는 서재에서 언제든 다시 볼 수 있으니 축하를 놓치는 것보다 저장이 중요하다.
 */
export const notifyNewBadges = async (
  bookId: string,
  navigate: (href: string) => void
) => {
  try {
    const { data } = await apiClient.get<NewBadgesResponse>(
      API_ENDPOINTS.books.newBadges(bookId)
    );
    const [first, ...rest] = data.badges;
    if (!first) return;

    // 배지마다 한 번 — 어떤 배지가 많이 나오는지 본다(id 는 배지 종류, 회원 정보 아님)
    for (const badge of data.badges) {
      trackEvent('badge_earn', { badge: badge.id, kind: badge.kind });
    }

    const names = data.badges.map((badge) => badgePresentation(badge).title);
    toast.success(
      rest.length
        ? `새 배지 ${data.badges.length}개를 받았어요`
        : '새 배지를 받았어요',
      {
        description: names.join(' · '),
        icon: <BadgeMedal badge={first} size={22} className={styles.medal} />,
        classNames: {
          toast: styles.toast,
          icon: styles.icon,
          actionButton: styles.action,
        },
        duration: 6000,
        action: data.username
          ? {
              label: '보기',
              onClick: () => navigate(`/${data.username}/badges`),
            }
          : undefined,
      }
    );
  } catch (error) {
    console.warn('새 배지 확인 실패:', error);
  }
};

import type { PublicTasteHistoryItem } from '@/entities/taste-analysis/types';

export type LibraryTaste = {
  id: string;
  createdAt: string;
  headline: string | null;
  topics: string[];
};

// 프로필에는 분석 근거와 책 정보를 보내지 않는다.
export const libraryTaste = (
  latest: PublicTasteHistoryItem | undefined
): LibraryTaste | null =>
  latest
    ? {
        id: latest.id,
        createdAt: latest.created_at,
        headline: latest.headline?.trim() || null,
        topics: [...new Set(latest.liked_topics ?? [])].slice(0, 3),
      }
    : null;

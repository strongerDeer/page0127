import { expect, it } from 'vitest';

import { libraryTaste } from './libraryTaste';

import type { PublicTasteHistoryItem } from '@/entities/taste-analysis/types';

const latest: PublicTasteHistoryItem = {
  id: 'result',
  created_at: '2026-11-29',
  personality_type: '유형',
  analyzed_books_count: null,
  headline: '한 줄',
  liked_topics: ['소설', '역사', '과학', '여행'],
};
it('프로필에는 한 줄과 중복 없는 세 주제만 남긴다', () => {
  const result = libraryTaste({
    ...latest,
    liked_topics: ['소설', '소설', '역사', '과학', '여행'],
    evidence: [
      {
        book_id: 'a',
        title: '제목',
        reason: '근거',
        cover_image: null,
        topics: [],
      },
    ],
  });
  expect(result).toEqual({
    id: latest.id,
    createdAt: latest.created_at,
    headline: '한 줄',
    topics: ['소설', '역사', '과학'],
  });
  expect(libraryTaste(undefined)).toBeNull();
});

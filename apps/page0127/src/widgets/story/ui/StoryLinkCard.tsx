import { storyPath } from '@/entities/story/model/paths';
import { getPublishedStories } from '@/entities/story/server';

import { StoryLinkBanner } from './StoryLinkBanner';

import type { StorySummary } from '@/entities/story';

/**
 * 책 정보 페이지 → 책 이야기로 가는 카드. 공개 글이 있는 책에서만 그린다.
 *
 * 2026-12-04 HJ ①안: 테두리 한 줄짜리 링크라 "여기에만 있는 정보"로 안 읽혔다.
 * → 별점 줄 바로 아래로 올리고, 그림(대표 이미지·관계도) + 들어 있는 것(칩) + 버튼으로 키운다.
 * 2026-12-05 HJ: 카드 바탕은 흰색(bg-card), 읽기 버튼은 브랜드 파랑(primary).
 *
 * 공개 글 목록은 한 벌만 캐시해서(getPublishedStories) 책 정보 페이지마다 DB 를 부르지 않는다.
 * 어드민에서 글을 공개하면 책 정보 페이지 캐시도 함께 버린다(revalidateStoryPages).
 * 카드 전체가 링크라 버튼 모양은 <span> 이다(링크 안에 버튼을 넣지 않는다).
 */
export const StoryLinkCard = async ({ bookId }: { bookId: string }) => {
  const stories = await getPublishedStories().catch((error: unknown) => {
    console.warn(
      '[blog] 책 이야기 카드 조회 실패:',
      error instanceof Error ? error.message : error
    );
    return [] as StorySummary[];
  });
  const story = stories.find((item) => item.bookId === bookId);
  if (!story) return null;

  return <StoryLinkBanner story={story} href={storyPath(story.slug)} />;
};

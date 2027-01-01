import type { StorySummary } from '@/entities/story';

export type StoryListEntry = Pick<
  StorySummary,
  | 'id'
  | 'slug'
  | 'bookIsbn'
  | 'title'
  | 'description'
  | 'author'
  | 'bookTitle'
  | 'characterNames'
  | 'kind'
  | 'publishedAt'
  | 'coverImage'
  | 'coverPosition'
  | 'leadStat'
  | 'mapImage'
  | 'mapCards'
> & { mapCardCount: number };

/** 목록의 검색과 갤러리에 필요한 정보만 브라우저로 보낸다. */
export const toStoryListEntry = (story: StorySummary): StoryListEntry => ({
  id: story.id,
  slug: story.slug,
  bookIsbn: story.bookIsbn,
  title: story.title,
  description: story.description,
  author: story.author,
  bookTitle: story.bookTitle,
  characterNames: story.characterNames,
  kind: story.kind,
  publishedAt: story.publishedAt,
  coverImage: story.coverImage,
  coverPosition: story.coverPosition,
  leadStat: story.leadStat,
  mapImage: story.mapImage,
  mapCards: story.mapCards.slice(0, 1),
  mapCardCount: story.mapCards.length,
});

import type { Story } from '@/entities/story';
import type { RankingBook } from '@/entities/story/model/chartBlock';

export const STORY_PREVIEW_READY = 'page0127:story-preview-ready';
export const STORY_PREVIEW_DRAFT = 'page0127:story-preview-draft';

export type StoryPreviewBook = {
  id: string | null;
  cover_image: string | null;
  provider_item_id?: string | null;
  publisher?: string | null;
};

export type StoryPreviewDraft = Pick<
  Story,
  | 'slug'
  | 'poll'
  | 'title'
  | 'bookTitle'
  | 'author'
  | 'rating'
  | 'kind'
  | 'publishedAt'
  | 'body'
  | 'firstHeading'
  | 'mapImage'
  | 'mapCards'
  | 'characters'
> & {
  book: StoryPreviewBook | null;
  rankingBooks?: RankingBook[];
};

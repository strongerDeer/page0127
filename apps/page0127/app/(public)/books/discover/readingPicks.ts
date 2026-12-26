import { storyPath } from '@/entities/story/model/paths';

import type { StorySummary } from '@/entities/story';

type PickSource = Pick<
  StorySummary,
  'title' | 'slug' | 'coverImage' | 'coverPosition'
>;
export function readingPicks(stories: PickSource[]) {
  return stories.slice(0, 4).map((story) => ({
    image: story.coverImage,
    position: story.coverPosition,
    title: story.title.split(' | ')[0],
    href: storyPath(story.slug),
  }));
}

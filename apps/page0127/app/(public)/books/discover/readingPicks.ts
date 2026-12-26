import { mapThumb } from '@/entities/story/model/mapThumb';
import { storyMapPath, storyPath } from '@/entities/story/model/paths';

import type { StorySummary } from '@/entities/story';

type PickSource = Pick<
  StorySummary,
  | 'title'
  | 'slug'
  | 'coverImage'
  | 'coverPosition'
  | 'mapImage'
  | 'mapCards'
  | 'bookTitle'
>;

export function readingPicks(stories: PickSource[]) {
  const articles = stories.slice(0, 3).map((story) => ({
    image: story.coverImage,
    position: story.coverPosition,
    title: story.title.split(' | ')[0],
    href: storyPath(story.slug),
  }));
  const map = stories.find((story) => mapThumb(story));
  return {
    articles,
    map: map && {
      image: mapThumb(map),
      position: 'center top',
      title: map.bookTitle || map.title,
      href: storyMapPath(map.slug),
    },
  };
}

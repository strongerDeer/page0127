import { mapThumb } from '@/entities/story/model/mapThumb';
import {
  storyMapPath,
  storyPath,
  storyShareImagePath,
} from '@/entities/story/model/paths';

import type { StorySummary } from '@/entities/story';

type PickSource = Pick<
  StorySummary,
  | 'title'
  | 'slug'
  | 'updatedAt'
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
      image: {
        src: storyShareImagePath(map.slug, map.updatedAt),
        width: 1200,
        height: 630,
      },
      title: map.bookTitle || map.title,
      href: storyMapPath(map.slug),
    },
  };
}

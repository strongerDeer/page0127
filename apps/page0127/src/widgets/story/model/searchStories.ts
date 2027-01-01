import { mapThumb } from '@/entities/story/model/mapThumb';
import { storyKindLabel } from '@/entities/story/model/paths';

import type { StorySummary } from '@/entities/story';

const normalize = (text: string) =>
  text.normalize('NFKC').toLowerCase().replaceAll('·', '');

export const matchingCharacter = (
  story: Pick<StorySummary, 'characterNames'>,
  query: string
) => {
  if (!query.trim()) return;
  const terms = normalize(query).trim().split(/\s+/);
  return story.characterNames.find((name) =>
    terms.some((term) => normalize(name).replace(/\s+/g, '').includes(term))
  );
};

type SearchableStory = Pick<
  StorySummary,
  | 'bookTitle'
  | 'author'
  | 'characterNames'
  | 'title'
  | 'description'
  | 'kind'
  | 'mapImage'
  | 'mapCards'
>;

export const searchStories = <T extends SearchableStory>(
  stories: T[],
  query: string
) => {
  const terms = normalize(query).trim().split(/\s+/);
  if (!terms[0]) return stories;

  return stories.filter((story) => {
    // 책 제목의 띄어쓰기는 무시하고, 여러 단어는 서로 다른 칸에 있어도 찾는다.
    const fields = [
      story.bookTitle,
      story.author,
      ...story.characterNames,
      story.title,
      story.description,
      storyKindLabel(story),
      mapThumb(story) ? '인물관계도' : '',
    ].map((field) => normalize(field).replace(/\s+/g, ''));
    return terms.every((term) => fields.some((field) => field.includes(term)));
  });
};

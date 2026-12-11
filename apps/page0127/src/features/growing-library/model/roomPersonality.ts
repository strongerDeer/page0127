import {
  PERSONALITY_SLUGS,
  type PersonalitySlug,
} from '@/entities/taste-analysis/model/personalityImages';
import {
  PERSONALITY_FAMILIES,
  READING_PERSONALITY_TYPES,
} from '@/entities/taste-analysis/model/personalityTypes';

import { ROOM_LOOK_ASSETS } from '../config/sceneAssets';

import type { BackgroundPlace } from '../config/backgrounds';
import type { AuthorCollection, ShelfBook } from './shelfLayout';

export type RoomPersonality = PersonalitySlug;
export const DEFAULT_ROOM_PERSONALITY: RoomPersonality = 'others-day';

const personalitySlugs: Readonly<Partial<Record<string, RoomPersonality>>> =
  PERSONALITY_SLUGS;

export const ROOM_PERSONALITY_GROUPS = PERSONALITY_FAMILIES.map(({ name }) => ({
  name,
  types: READING_PERSONALITY_TYPES.filter(
    ({ family }) => family === name
  ).flatMap(({ name }) => {
    const id = personalitySlugs[name];
    return id ? [{ id, name }] : [];
  }),
}));

type RoomLook = {
  place: BackgroundPlace;
  landscape?: string;
  rug?: string;
  artwork?: string;
  windowTree?: boolean;
  distantBuildings?: boolean;
};

const rug = (variant: string) =>
  `/images/library-preview/props/room-rug-${variant}-v1.webp`;

const portrait = (id: RoomPersonality) =>
  `/images/library-preview/props/room-frame-${id}-v1.webp`;

const landscape = (id: RoomPersonality) =>
  `/images/library-preview/backgrounds/room-window-${id}-v1.webp`;

const roomLook = (
  id: RoomPersonality,
  place: BackgroundPlace,
  rugSrc: string
): RoomLook => ({
  place,
  rug: rugSrc,
  artwork: portrait(id),
  landscape: landscape(id),
});

const ORIGINAL_RUG = '/images/library-preview/props/rug.webp';

export const ROOM_LOOKS: Record<RoomPersonality, RoomLook> = {
  character: roomLook('character', 'garden', rug('cream')),
  'next-page': roomLook('next-page', 'coast', rug('navy-pinstripe')),
  'mind-map': roomLook('mind-map', 'sea', rug('bluegray')),
  'others-day': { place: 'garden', rug: ROOM_LOOK_ASSETS.linenRug },
  'how-world': roomLook('how-world', 'sky', ROOM_LOOK_ASSETS.gridRug),
  history: roomLook('history', 'coast', rug('oat-border')),
  'one-field': roomLook('one-field', 'sea', rug('navy')),
  'one-author': { place: 'sea', artwork: ROOM_LOOK_ASSETS.horizonPrint },
  'all-genres': roomLook('all-genres', 'coast', ORIGINAL_RUG),
  habit: roomLook('habit', 'sky', rug('navy-pinstripe')),
  underline: {
    place: 'sky',
    rug: ROOM_LOOK_ASSETS.linenRug,
    artwork: ROOM_LOOK_ASSETS.horizonPrint,
    distantBuildings: false,
  },
  style: roomLook('style', 'sea', rug('bluegray')),
  'work-skills': roomLook('work-skills', 'sky', ROOM_LOOK_ASSETS.gridRug),
  'new-frame': {
    place: 'sky',
    rug: ROOM_LOOK_ASSETS.gridRug,
    windowTree: false,
    distantBuildings: true,
  },
  pause: roomLook('pause', 'garden', rug('oat-oval')),
  kindness: roomLook('kindness', 'garden', rug('coral-border')),
};

const MIN_AUTHOR_BOOKS = 3;

/** 상세를 볼 수 있는 완독 기록에서 같은 작가가 가장 많이 나온 묶음을 고른다. */
export const authorCollectionFor = (
  books: ShelfBook[]
): AuthorCollection | undefined => {
  const authors = new Map<string, ShelfBook[]>();
  for (const book of books) {
    const name = book.detail?.author?.trim();
    if (!name) continue;
    const group = authors.get(name) ?? [];
    group.push(book);
    authors.set(name, group);
  }
  let collection: AuthorCollection | undefined;
  for (const [name, group] of authors) {
    if (
      group.length >= MIN_AUTHOR_BOOKS &&
      group.length > (collection?.books.length ?? 0)
    ) {
      collection = { name, books: group };
    }
  }
  return collection;
};

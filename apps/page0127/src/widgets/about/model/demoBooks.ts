const DEMO_IMAGES = '/images/home-demo';

export const demoCoverSrc = (name: string) =>
  `${DEMO_IMAGES}/covers/${name}.webp`;

export const SHARE_LINK_COVERS = [
  'contradiction',
  'greenhouse',
  'great-gatsby',
  'love-in-the-big-city',
  'world-of-children',
] as const;

export const SHARE_STORY_COVERS = [
  'we-do-not-part',
  'almond',
  'reasons-for-travel',
  'president-writing',
] as const;

export const CHEMISTRY_SHARED_COVERS = [
  'great-gatsby',
  'president-writing',
] as const;

export type DemoSpine = readonly [name: string, width: number];

export const demoSpineSrc = (name: string) =>
  `${DEMO_IMAGES}/spines/${name}.webp`;

// null은 두 사람이 함께 읽은 책을 위로 뽑은 자리다.
export const CHEMISTRY_SHELVES = [
  {
    who: '나',
    spines: [
      ['small-things', 24],
      ['beyond-goodbye', 29],
      null,
      ['single-life', 32],
      ['life-of-love', 36],
      null,
      ['room-nineteen', 29],
      ['sincere-friendship', 17],
      ['this-is-water', 19],
      ['the-stranger', 17],
    ],
  },
  {
    who: '혜진',
    spines: [
      ['contradiction', 28],
      null,
      ['greenhouse', 43],
      ['love-in-the-big-city', 36],
      null,
      ['we-do-not-part', 28],
      ['world-of-children', 21],
      ['little-prince', 22],
      ['demian', 15],
      ['yours-is-the-story', 33],
    ],
  },
] as const satisfies readonly {
  who: string;
  spines: readonly (DemoSpine | null)[];
}[];

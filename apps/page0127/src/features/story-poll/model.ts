export type PollChoice = {
  id: string;
  label: string;
  description?: string;
  illustration?: string;
  writeIn?: true;
};

export type StoryPollDefinition = {
  slug: string;
  question: string;
  title?: string;
  layout: 'book' | 'portrait-grid' | 'list';
  choices: readonly PollChoice[];
};

export type PollShares = Record<string, number>;
export type PollBallot =
  { choice: null } | { choice: string; shares: PollShares | null };

export type PollResponse = PollBallot & { recorded?: boolean };

export const STORY_POLLS: readonly StoryPollDefinition[] = [
  {
    slug: 'mosun',
    title: '당신의 선택은?',
    question: '내가 안진진이라면 누구를 선택할까?',
    layout: 'book',
    choices: [
      { id: 'nayounggyu', label: '나영규', description: '계획적인' },
      { id: 'kimjangwoo', label: '김장우', description: '자유로운' },
      { id: 'other', label: '기타', writeIn: true },
    ],
  },
  {
    slug: 'christmas-carol',
    question:
      '크리스마스이브에 한 유령을 만날 수 있다면, 누구를 만나고 싶어요?',
    layout: 'portrait-grid',
    choices: [
      {
        id: 'past',
        label: '과거의 유령',
        illustration: '/images/stories/christmas-carol-poll-ghost-past.webp',
      },
      {
        id: 'present',
        label: '현재의 유령',
        illustration: '/images/stories/christmas-carol-poll-ghost-present.webp',
      },
      {
        id: 'future',
        label: '미래의 유령',
        illustration: '/images/stories/christmas-carol-poll-ghost-future.webp',
      },
    ],
  },
  {
    slug: 'honmono',
    question: '일곱 편 중 가장 인상 깊었던 한 편은?',
    layout: 'list',
    choices: [
      { id: 'guilty-club', label: '길티 클럽: 호랑이 만지기' },
      { id: 'smooth', label: '스무드' },
      { id: 'honmono', label: '혼모노' },
      { id: 'gui-house', label: '구의 집: 갈월동 98번지' },
      { id: 'friendly-feelings', label: '우호적 감정' },
      { id: 'pregnancy', label: '잉태기' },
      { id: 'metal', label: '메탈' },
    ],
  },
  {
    slug: 'brahms',
    title: '투표 · 시몽 vs 로제',
    question: '내가 폴이라면, 누구에게 더 마음이 갈까요?',
    layout: 'book',
    choices: [
      {
        id: 'simon',
        label: '시몽',
        description: '마음을 솔직하게 표현하는 사람',
      },
      { id: 'roger', label: '로제', description: '오래 함께한 익숙한 사람' },
    ],
  },
];

export function getStoryPoll(slug: string): StoryPollDefinition | undefined {
  return STORY_POLLS.find((poll) => poll.slug === slug);
}

export function storyPollPath(slug: string) {
  return `/api/story-polls/${slug}`;
}

export const OTHER_ANSWER_LIMIT = 200;

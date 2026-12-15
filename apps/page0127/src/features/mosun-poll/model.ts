export const MOSUN_CHOICES = [
  { id: 'nayounggyu', label: '나영규', description: '계획적인' },
  { id: 'kimjangwoo', label: '김장우', description: '자유로운' },
  { id: 'other', label: '기타', description: '' },
] as const;

export type MosunChoice = (typeof MOSUN_CHOICES)[number]['id'];
export type MosunShares = Record<MosunChoice, number>;
export type MosunBallot =
  { choice: null } | { choice: MosunChoice; shares: MosunShares | null };

export const MOSUN_VOTE_PATH = '/api/story-polls/mosun';
export const OTHER_ANSWER_LIMIT = 200;

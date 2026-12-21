export type StoryPollConfig = {
  question: string;
  choices: { id: string; label: string; description?: string }[];
  placement: 'map' | 'end';
  closed: boolean;
};

export const POLL_LIMITS = {
  choices: 7,
  question: 120,
  label: 36,
  description: 60,
};

// 편집기와 공개 페이지, 투표 API가 같은 형식만 사용한다. 요청에 섞인 추가 필드는 저장하지 않는다.
export function parseStoryPoll(raw: unknown): StoryPollConfig | null {
  if (!raw || typeof raw !== 'object') return null;
  const { question, choices, placement, closed } =
    raw as Partial<StoryPollConfig>;
  if (
    typeof question !== 'string' ||
    !question.trim() ||
    question.trim().length > POLL_LIMITS.question ||
    !Array.isArray(choices) ||
    choices.length < 2 ||
    choices.length > POLL_LIMITS.choices ||
    (placement !== 'map' && placement !== 'end') ||
    typeof closed !== 'boolean'
  )
    return null;
  const clean: StoryPollConfig['choices'] = [];
  for (const item of choices) {
    if (
      !item ||
      typeof item.id !== 'string' ||
      !/^[a-z0-9-]{1,48}$/.test(item.id) ||
      typeof item.label !== 'string' ||
      !item.label.trim() ||
      item.label.trim().length > POLL_LIMITS.label ||
      (item.description !== undefined &&
        (typeof item.description !== 'string' ||
          item.description.trim().length > POLL_LIMITS.description))
    )
      return null;
    const label = item.label.trim();
    if (
      clean.some(
        (c) => c.id === item.id || c.label.toLowerCase() === label.toLowerCase()
      )
    )
      return null;
    const description = item.description?.trim();
    clean.push({ id: item.id, label, ...(description ? { description } : {}) });
  }
  return { question: question.trim(), choices: clean, placement, closed };
}

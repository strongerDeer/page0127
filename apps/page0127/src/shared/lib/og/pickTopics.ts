import { textWidth, truncate } from './theme';

/** 칩 한 줄(3개)이 1080 폭 안에 들어오는 한글 글자 수 예산 — '#'·여백 포함해 28px 기준으로 잡았다 */
const ROW_BUDGET = 24;
/** 한 칩의 최대 폭 — 하나도 못 들어갈 때만 이 폭으로 자른다 */
const SINGLE_MAX = 12;

/**
 * 공유 이미지에 올릴 '함께 좋아하는 주제' 칩을 고른다(12/5 HJ: 줄임표 과함).
 *
 * 예전에는 앞에서부터 3개를 8글자로 잘랐다. 그러면 '#따뜻한 여운의 ...'처럼
 * 긴 주제는 매번 잘렸다. 이제는 **짧은 주제부터** 한 줄 예산 안에서 채우고,
 * 긴 주제는 아예 뺀다(잘린 글자보다 온전한 짧은 칩이 낫다).
 * 짧은 것이 하나도 안 들어갈 때만 SINGLE_MAX 폭으로 자르고 줄임표를 붙인다.
 */
export const pickTopics = (interests: string[], limit = 3): string[] => {
  const sorted = [...interests]
    .map((topic) => topic.trim())
    .filter(Boolean)
    .sort((a, b) => textWidth(a) - textWidth(b));

  const picked: string[] = [];
  let used = 0;
  for (const topic of sorted) {
    // '#' 한 글자도 폭을 차지한다
    const width = textWidth(topic) + 0.55;
    if (picked.length >= limit || used + width > ROW_BUDGET) continue;
    picked.push(topic);
    used += width;
  }

  if (picked.length === 0 && sorted[0]) {
    return [`#${truncate(sorted[0], SINGLE_MAX)}`];
  }
  return picked.map((topic) => `#${topic}`);
};

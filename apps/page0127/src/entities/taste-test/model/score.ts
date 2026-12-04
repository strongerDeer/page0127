import { type TagKey, TASTE_QUESTIONS, type TasteQuestion } from './questions';

import type { PersonalitySlug } from '@/entities/taste-analysis/model/personalityImages';

/** 문항마다 고른 보기 번호 — 아직 안 고른 문항은 null */
export type TasteAnswers = readonly (number | null)[];

const typesOf = (question: TasteQuestion, index: number) =>
  question.kind === 'tag' ? [] : (question.options[index]?.types ?? []);

/**
 * 타입별로 문항에 몇 번 나오는지(보기 하나에 두 타입이면 반씩).
 * 동점일 때 덜 나오는 타입을 고르려고 쓴다 — 많이 나오는 타입은 점수를 모을 기회도 많아서다.
 * 4지선다 기준으로 환산한다 — 책 문항은 보기 8개(타입마다 2권)라 그대로 세면 책 타입이 두 배로 잡힌다.
 */
export const typeAvailability = (
  questions: readonly TasteQuestion[] = TASTE_QUESTIONS
): Map<PersonalitySlug, number> => {
  const avail = new Map<PersonalitySlug, number>();
  questions.forEach((q) => {
    const weight = 4 / q.options.length;
    q.options.forEach((_, i) => {
      const types = typesOf(q, i);
      types.forEach((t) =>
        avail.set(t, (avail.get(t) ?? 0) + weight / types.length)
      );
    });
  });
  return avail;
};

/** 답 배열 → 0 이상 정수(FNV-1a). 동점 고르기에만 쓴다 */
const answerHash = (answers: TasteAnswers): number => {
  let h = 0x811c9dc5;
  for (const a of answers) {
    h ^= (a ?? 9) + 1;
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
};

export type TasteScore = {
  slug: PersonalitySlug;
  tags: TagKey[];
  /** 책 문항에서 고른 책 */
  books: { title: string; author: string }[];
};

/**
 * 답 → 결과 타입·꼬리표.
 *
 * 1. 고른 보기의 타입에 1점(타입이 둘이면 반씩)
 * 2. 최고점이 여럿이면 문항에 덜 나오는 타입
 * 3. 그래도 같으면 답 조합으로 정해지는 하나(같은 답 → 같은 결과)
 */
export const scoreTasteTest = (
  answers: TasteAnswers,
  questions: readonly TasteQuestion[] = TASTE_QUESTIONS,
  /**
   * 'v1' = 2026-12-04 이전 규칙(동점 고르는 수에 꼬리표 답까지 들어감).
   * 그때 저장·공유된 ?a= 주소가 지금 규칙으로는 다른 타입이 될 수 있어서, 옛 주소를 "내 결과"로 다시 열 때만 쓴다.
   */
  rule: 'v2' | 'v1' = 'v2'
): TasteScore | null => {
  const score = new Map<PersonalitySlug, number>();
  const tags: TagKey[] = [];
  const books: TasteScore['books'] = [];

  questions.forEach((q, qi) => {
    const pick = answers[qi];
    if (pick == null) return;
    if (q.kind === 'tag') {
      const option = q.options[pick];
      if (option) tags.push(option.tag);
      return;
    }
    if (q.kind === 'book') {
      const option = q.options[pick];
      if (option) books.push({ title: option.title, author: option.author });
    }
    const types = typesOf(q, pick);
    types.forEach((t) => score.set(t, (score.get(t) ?? 0) + 1 / types.length));
  });

  if (score.size === 0) return null;

  const avail = typeAvailability(questions);
  const top = Math.max(...score.values());
  // 0.5 단위 점수라 부동소수 오차가 없다
  const leaders = [...score.keys()].filter((t) => score.get(t) === top);
  const rarest = Math.min(...leaders.map((t) => avail.get(t) ?? 0));
  const finalists = leaders.filter((t) => (avail.get(t) ?? 0) === rarest);
  // 그래도 여럿이면 답 조합으로 하나를 고른다. "먼저 고른 타입"으로 하면 1번 문항 타입이
  // 동점을 다 가져가서(모의 20만 번에 7.1% vs 4.1%) 고르게 나오지 않는다.
  // 같은 답이면 늘 같은 결과가 나오도록 무작위가 아니라 답에서 만든 수를 쓴다.
  // v2(2026-12-04 리뷰): 꼬리표 답은 빼고 타입 문항 답으로만 만든다 — 마지막 꼬리표(고전↔신간)만 바꿔도
  // 대표 성향이 바뀌던 문제. 꼬리표 문항 자리는 고정값(9)으로 채워 같은 길이를 유지한다.
  const hashInput =
    rule === 'v1'
      ? answers
      : answers.map((a, i) => (questions[i]?.kind === 'tag' ? null : a));
  const best = finalists[answerHash(hashInput) % finalists.length];

  return { slug: best, tags, books };
};

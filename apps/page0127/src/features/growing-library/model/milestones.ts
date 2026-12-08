import type { PropVisibility } from './props';

/**
 * 기록 따라 열리는 소품(수집 요소, HJ 2026-12-07).
 *
 * 다 읽은 책이 늘면 방에 소품이 하나씩 생긴다. "다음 소품까지 N권"이 보이면
 * 한 권 더 읽고 기록할 이유가 생기고, 소품이 많은 방일수록 자랑하고 싶어진다.
 * 책상·의자·독서대·아이맥은 처음부터 있다(방의 뼈대라서). 12일에 GPT 소품이 오면 여기에 이어 붙인다.
 * 숫자는 첫 주에 몇 개를 바로 얻고(1·3·5권), 뒤로 갈수록 간격이 벌어지게 잡았다.
 */
export const PROP_MILESTONES: { id: string; count: number }[] = [
  { id: 'rug', count: 1 },
  { id: 'desk-lamp', count: 3 },
  { id: 'mug', count: 5 },
  { id: 'plant', count: 10 },
  { id: 'print-olive', count: 20 },
  { id: 'cat-house', count: 30 },
  { id: 'cat', count: 50 },
  { id: 'vase', count: 100 },
];

/** 이 소품이 열리는 권수(목록에 없으면 0 = 처음부터) */
export const unlockCount = (id: string): number =>
  PROP_MILESTONES.find((milestone) => milestone.id === id)?.count ?? 0;

export const isUnlocked = (id: string, books: number): boolean =>
  books >= unlockCount(id);

/** 아직 안 열린 소품을 끈 상태 — 사용자가 켜 둔 값보다 우선한다 */
export const lockedProps = (books: number): PropVisibility =>
  Object.fromEntries(
    PROP_MILESTONES.filter((milestone) => books < milestone.count).map(
      (milestone) => [milestone.id, false]
    )
  );

/** 다음에 열릴 소품(다 열었으면 null) */
export const nextMilestone = (
  books: number
): { id: string; count: number; left: number } | null => {
  const next = PROP_MILESTONES.find((milestone) => books < milestone.count);
  return next ? { ...next, left: next.count - books } : null;
};

/** from 권에서 to 권이 되는 동안 새로 열린 소품(열린 순서) — 한 해 결산에 쓴다 */
export const unlockedBetween = (from: number, to: number): string[] =>
  PROP_MILESTONES.filter(
    (milestone) => milestone.count > from && milestone.count <= to
  ).map((milestone) => milestone.id);

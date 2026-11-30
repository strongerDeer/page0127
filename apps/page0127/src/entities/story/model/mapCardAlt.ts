import type { StoryImage } from './types';

/**
 * 예전 어드민이 카드를 올릴 때 자동으로 붙이던 alt — "대온실 수리 보고서 인물관계도 4".
 * 번호가 "올릴 때의 카드 수" 기준이라 카드를 빼고 다시 올리면 겹쳤다(4,4,3,4).
 * 이런 값은 사람이 쓴 설명이 아니므로 빈칸처럼 다룬다 → 이미 저장된 글도 다시 저장 없이 고쳐진다.
 */
const LEGACY_AUTO_ALT = /인물관계도\s*\d+$/;

/** 사람이 직접 쓴 카드 alt 만 남긴다. 비었거나 옛 자동 번호면 '' */
export const ownCardAlt = (alt: string): string => {
  const trimmed = alt.trim();
  return LEGACY_AUTO_ALT.test(trimmed) ? '' : trimmed;
};

/**
 * 모바일 카드 한 장의 alt (HJ 2026-11-30 C안).
 *
 * - 어드민에서 직접 쓴 설명이 있으면 그대로
 * - 없으면 전체 그림 설명 + "(2/4)" — 번호를 저장하지 않고 그릴 때 계산하니 순서가 바뀌어도 늘 맞다
 */
export const mapCardAlt = ({
  card,
  index,
  total,
  fullAlt,
}: {
  card: StoryImage;
  index: number;
  total: number;
  fullAlt: string;
}): string => {
  const own = ownCardAlt(card.alt);
  if (own) return own;
  const base = fullAlt.trim() || '인물관계도';
  return `${base} (${index + 1}/${total})`;
};

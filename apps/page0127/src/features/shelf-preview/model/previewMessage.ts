import { FIRST_IMPRESSION_MIN_BOOKS } from '@/entities/taste-analysis/model/firstImpression';

/**
 * 책장 아래 한 줄 — 판단("~쪽으로 기울어 있다")이 아니라 다음 단계를 말한다.
 * 세 권 전에는 첫인상까지 남은 권수만 말한다(홈 부제의 약속).
 * 세 권부터는 말하지 않는다 — 첫인상 카드 아랫줄이 "평가한 완독 책 5권이면 더 자세한 리포트"를
 * 이미 말해서, 여기서 "2권만 더 모이면 취향 노트"까지 하면 같은 5권 이야기를 두 번 했다(2026-12-03 HJ).
 * 다음 할 일은 저장 버튼이 말한다.
 */
export const toShelfPreviewMessage = (count: number): string | null => {
  if (count <= 0) return null;
  if (count < FIRST_IMPRESSION_MIN_BOOKS) {
    return `${FIRST_IMPRESSION_MIN_BOOKS - count}권만 더 고르면 첫인상을 알려드릴게요.`;
  }
  return null;
};

/**
 * 점수 구간 색 — 오늘의 문장 결과와 같은 3색 언어(파랑·민트·보라)
 * 75↑ 브랜드 파랑 · 60대 민트 · 그 아래 보라. 화면·공유 이미지가 함께 쓴다.
 */
export type ScoreTone = 'best' | 'good' | 'okay';

export const getScoreTone = (score: number): ScoreTone =>
  score >= 75 ? 'best' : score >= 60 ? 'good' : 'okay';

export const SCORE_TONE_COLORS: Record<ScoreTone, string> = {
  best: '#2d78db',
  good: '#14b8a6',
  okay: '#7a5cf0',
};

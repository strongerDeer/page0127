/**
 * "한 사람의 기록" 칸의 옅은 파란 바탕 — 책 정보(소개·책 이야기)와 한눈에 구분되게.
 *
 * 2026-12-09 HJ: 내 기록 페이지의 한줄평·메모·모은 문장, 책 정보 페이지의 "서재 주인의 기록" 카드가 같이 쓴다.
 * 큰 면이라 민트가 아니라 브랜드 파랑의 아주 옅은 tint 만 쓴다(no-mint-fill 결정).
 * `<Card className={RECORD_SURFACE_CLASS}>` 처럼 Card 바탕(bg-card) 위에 덮어 쓴다.
 */
export const RECORD_SURFACE_CLASS = 'border-primary/20 bg-primary/5';

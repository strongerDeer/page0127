import type { HeroSlide } from '../types';

/**
 * 홈 띠지에 돌릴 배너 — '직접 띠지'를 고른 게시 중 슬라이드 전부(BeltCarousel).
 *
 * 표지는 여기서 고르지 않는다 — 표지 테마 테이블(cover_themes)에서 따로 하나 읽는다
 * (2026-12-01 HJ "배너랑 표지 분리"). 예전엔 slides[0] 하나가 띠지와 표지를 함께 정해서,
 * 크리스마스 표지를 띄우려면 어린 왕자 띠지 배너의 노출을 꺼야 했다.
 */
export const pickHomeBelts = (slides: HeroSlide[]): HeroSlide[] =>
  slides.filter((s) => s.beltStyle === 'custom');

/**
 * 롤링 띠지의 첫 장 — 방문마다 무작위(2026-12-01 HJ ③).
 *
 * 홈을 몇 초 만에 떠나는 사람도 있어서 늘 1번부터 시작하면 1번만 노출이 쏠린다.
 * **서버에서** 불러 prop 으로 넘긴다 — 클라이언트에서 고르면 서버 HTML 과 달라 하이드레이션 불일치.
 * random 은 테스트에서 바꿔 끼우려고 받는다.
 */
export const pickBeltStart = (
  count: number,
  random: () => number = Math.random
): number => (count > 1 ? Math.floor(random() * count) % count : 0);

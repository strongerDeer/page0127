import type { HeroCover, HeroSlide } from '../types';

/**
 * 홈 표지에 쓸 것을 게시 중인 슬라이드에서 나눠 고른다(2026-12-01 HJ "배너랑 표지 분리").
 *
 * - 띠지: '직접 띠지'를 고른 슬라이드 **전부** → 롤링(BeltCarousel)
 * - 표지: '표지 갈아입히기'를 고른 슬라이드 중 순서상 첫째 하나 → 기간 동안 고정
 *
 * 예전엔 slides[0] 하나가 띠지와 표지를 함께 정해서, 크리스마스 표지를 띄우려면
 * 어린 왕자 띠지 배너의 노출을 꺼야 했다. 이제 둘이 따로 고른다.
 */
export const pickHomeBanner = (
  slides: HeroSlide[]
): { belts: HeroSlide[]; cover: HeroCover | null } => ({
  belts: slides.filter((s) => s.beltStyle === 'custom'),
  cover: slides.find((s) => s.cover.style === 'custom')?.cover ?? null,
});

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

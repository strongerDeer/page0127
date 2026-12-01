import { WREATH_MARKUP, WREATH_VIEWBOX } from '@/shared/lib/christmasWreath';

/**
 * 책 뒤 크리스마스 리스 (HJ 2026-12-01 E2) — 굵은 링 + 전구·구슬·오너먼트·별·열매, 매듭 없음.
 * 그림은 공유 이미지와 같은 SVG 조각(shared/lib/christmasWreath)을 쓴다.
 *
 * <img src="data:…"> 로 넣지 않는 이유: 그림 요소는 LCP 후보가 된다(11/30 종이결 회귀). 인라인 SVG 는 후보가 아니다.
 * innerHTML 은 코드 안 고정 문자열이라(사용자 입력 없음) 안전하다.
 */
export const ChristmasWreath = ({ className }: { className?: string }) => (
  <svg
    className={className}
    viewBox={`0 0 ${WREATH_VIEWBOX} ${WREATH_VIEWBOX}`}
    aria-hidden
    focusable='false'
    dangerouslySetInnerHTML={{ __html: WREATH_MARKUP }}
  />
);

import { SUN_MARKUP, SUN_VIEWBOX } from '@/shared/lib/newYearSun';

/**
 * 책 뒤 해돋이 (HJ 2026-12-01 새해 첫 문장 A안) — 크리스마스 리스와 같은 자리·같은 방식.
 * 인라인 SVG 라 LCP 후보가 아니다. innerHTML 은 코드 안 고정 문자열(사용자 입력 없음).
 */
export const NewYearSun = ({ className }: { className?: string }) => (
  <svg
    className={className}
    viewBox={`0 0 ${SUN_VIEWBOX} ${SUN_VIEWBOX}`}
    aria-hidden
    focusable='false'
    dangerouslySetInnerHTML={{ __html: SUN_MARKUP }}
  />
);

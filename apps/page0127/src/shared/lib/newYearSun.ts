/**
 * 새해 첫 문장 해돋이 그림 (HJ 2026-12-01 A안) — 책 뒤로 떠오르는 금빛 해.
 *
 * 평면 단색 두 겹(바깥 옅은 빛 + 해). 빨간 해는 흰 바탕에서 다른 나라 국기처럼 읽힐 수 있어 금빛 주황으로 둔다.
 * 화면(인라인 SVG)과 공유 이미지(satori, data URI)가 같은 그림을 쓰도록 여기 한 곳에서 만든다 → 새 이미지 요청 없음.
 */
export const SUN_VIEWBOX = 240;

const GLOW = '#f7c98a';
const SUN = '#ffb547';

/** <svg viewBox="0 0 240 240"> 안에 들어갈 조각 — 고정 그림(사용자 입력 없음) */
export const SUN_MARKUP =
  `<circle cx="120" cy="120" r="112" fill="${GLOW}"/>` +
  `<circle cx="120" cy="120" r="98" fill="${SUN}"/>`;

/** 공유 이미지용 — 위 절반만(종이 위 가장자리에서 해가 떠오르는 모양). 240×120 */
export const sunRiseDataUri = () =>
  `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SUN_VIEWBOX} ${SUN_VIEWBOX / 2}">${SUN_MARKUP}</svg>`
  )}`;

/**
 * 새해 첫 문장 해돋이 그림 (HJ 2026-12-01 N3 한지 미색)
 *
 * 미색 바탕 위 금빛 해 하나, 아래쪽을 바탕색 가로줄 세 개로 끊어 "바다 위로 떠오르는 해"처럼 읽히게 한다.
 * 평면 단색. 빨간 해는 다른 나라 국기처럼 읽힐 수 있어 금빛 주황으로 둔다.
 * 화면(인라인 SVG)과 공유 이미지(satori, data URI)가 같은 그림을 쓰도록 여기 한 곳에서 만든다 → 새 이미지 요청 없음.
 */
export const SUN_VIEWBOX = 240;

/** 무대 바탕(한지 미색) — 해를 끊는 가로줄도 이 색이라 바탕과 같아야 한다 */
export const NEW_YEAR_PAPER = '#f6efe3';

const SUN = '#f3a93c';

/** <svg viewBox="0 0 240 240"> 안에 들어갈 조각 — 고정 그림(사용자 입력 없음) */
export const SUN_MARKUP =
  `<circle cx="120" cy="120" r="100" fill="${SUN}"/>` +
  `<rect x="0" y="150" width="240" height="4" fill="${NEW_YEAR_PAPER}"/>` +
  `<rect x="0" y="168" width="240" height="6" fill="${NEW_YEAR_PAPER}"/>` +
  `<rect x="0" y="190" width="240" height="9" fill="${NEW_YEAR_PAPER}"/>`;

/** 공유 이미지에서 쓰는 높이(240 기준) — 마지막 가로줄 아래까지만 자른다 */
export const SUN_CROP_HEIGHT = 206;

/** 공유 이미지용 SVG data URI — 해 아래 끝을 잘라 종이 위에 얹는다 */
export const sunDataUri = () =>
  `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SUN_VIEWBOX} ${SUN_CROP_HEIGHT}">${SUN_MARKUP}</svg>`
  )}`;

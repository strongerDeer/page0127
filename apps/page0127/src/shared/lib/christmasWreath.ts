/**
 * 크리스마스 리스 그림 (HJ 2026-12-01 E2 시안 → 참고 그림 두 장을 보고 "더 풍성하게")
 *
 * 굵은 초록 링(가장자리는 동글동글) 위에 전구 줄·흰 구슬 줄·오너먼트·별·빨간 열매. 매듭(리본)은 없다(HJ "리본은 빼도 돼").
 * 평면 단색 — 그라데이션·3D 는 page0127. 그림 문법이 아니다(당근도 평면).
 *
 * 오늘의 문장 화면(인라인 SVG)과 공유 이미지(satori, data URI)가 같은 그림을 쓰도록 SVG 조각 문자열을 여기 한 곳에서 만든다.
 * 그림 파일이 아니라 계산이라 새 이미지 요청이 없다(LCP 영향 X). 난수를 쓰지 않아 서버·브라우저가 같은 글자를 만든다.
 */
export const WREATH_VIEWBOX = 240;

const C = WREATH_VIEWBOX / 2;
const R = 88;

const GREEN = '#2b6a43';
const WIRE = '#1d4a2f';
const RED = '#d64554';
const RED_DARK = '#c23a49';
const RED_LIGHT = '#e0606d';
const GOLD = '#f5c445';
const BULBS = [GOLD, '#4aa3e0', '#9bd36a', '#f08a3c', RED_LIGHT] as const;

const round = (n: number) => Math.round(n * 10) / 10;
const TAU = Math.PI * 2;

/** 각도·반지름 → 좌표 */
const at = (angle: number, radius: number) =>
  [
    round(C + Math.cos(angle) * radius),
    round(C + Math.sin(angle) * radius),
  ] as const;

/** 굵은 링 + 바깥·안쪽 가장자리의 동그란 잎 뭉치 */
const band = () => {
  let out = `<circle cx="${C}" cy="${C}" r="${R}" fill="none" stroke="${GREEN}" stroke-width="38"/>`;
  for (let i = 0; i < 40; i += 1) {
    const [x, y] = at((i / 40) * TAU, R + 18);
    out += `<circle cx="${x}" cy="${y}" r="7" fill="${GREEN}"/>`;
  }
  for (let i = 0; i < 28; i += 1) {
    const [x, y] = at((i / 28) * TAU + 0.05, R - 18);
    out += `<circle cx="${x}" cy="${y}" r="6" fill="${GREEN}"/>`;
  }
  return out;
};

/** 전구 줄 — 링을 따라 물결치는 전선 + 색 전구 30개 */
const lights = () => {
  const wave = (angle: number) => R + Math.sin(angle * 9) * 9;
  const points = Array.from({ length: 121 }, (_, i) => {
    const a = (i / 120) * TAU;
    return at(a, wave(a)).join(',');
  }).join(' ');
  let out = `<polyline points="${points}" fill="none" stroke="${WIRE}" stroke-width="1.2"/>`;
  for (let i = 0; i < 30; i += 1) {
    const a = (i / 30) * TAU + 0.08;
    const [x, y] = at(a, wave(a));
    const rotate = round((a * 180) / Math.PI);
    out +=
      `<g transform="rotate(${rotate} ${x} ${y})">` +
      `<rect x="${round(x - 1.6)}" y="${round(y - 5.5)}" width="3.2" height="2.6" fill="${WIRE}"/>` +
      `<ellipse cx="${x}" cy="${round(y - 0.5)}" rx="3.4" ry="4.4" fill="${BULBS[i % BULBS.length]}"/>` +
      `</g>`;
  }
  return out;
};

/** 흰 구슬 줄 — 링 네 군데에 늘어진 호 */
const beads = () => {
  let out = '';
  const arcs: [number, number][] = [
    [0.2, 0.9],
    [1.9, 2.6],
    [3.4, 4.1],
    [5.0, 5.7],
  ];
  for (const [from, to] of arcs) {
    for (let a = from; a <= to; a += 0.07) {
      const sag = Math.sin(((a - from) / (to - from)) * Math.PI) * 12;
      const [x, y] = at(a, R + 15 - sag);
      out += `<circle cx="${x}" cy="${y}" r="1.5" fill="#fff"/>`;
    }
  }
  return out;
};

const starPoints = (x: number, y: number, r: number) =>
  Array.from({ length: 10 }, (_, k) => {
    const a = -Math.PI / 2 + (k * Math.PI) / 5;
    const rr = k % 2 ? r * 0.45 : r;
    return `${round(x + Math.cos(a) * rr)},${round(y + Math.sin(a) * rr)}`;
  }).join(' ');

const ORNAMENTS = {
  ball: (x: number, y: number) =>
    `<rect x="${round(x - 2.5)}" y="${round(y - 11)}" width="5" height="3.5" rx="1" fill="#e9e3d6"/>` +
    `<circle cx="${x}" cy="${y}" r="8" fill="${RED}"/>` +
    `<rect x="${round(x - 8)}" y="${round(y - 1.6)}" width="16" height="3.2" fill="${GOLD}"/>`,
  star: (x: number, y: number) =>
    `<polygon points="${starPoints(x, y, 6.5)}" fill="${GOLD}"/>`,
  starLine: (x: number, y: number) =>
    `<polygon points="${starPoints(x, y, 6)}" fill="none" stroke="#fff" stroke-width="1.3" stroke-linejoin="round"/>`,
  berries: (x: number, y: number) =>
    `<circle cx="${round(x - 3.5)}" cy="${round(y + 1)}" r="4.2" fill="${RED}"/>` +
    `<circle cx="${round(x + 3.5)}" cy="${round(y + 1.5)}" r="4" fill="${RED_DARK}"/>` +
    `<circle cx="${x}" cy="${round(y - 3.5)}" r="3.8" fill="${RED_LIGHT}"/>`,
} as const;

const ORNAMENT_ORDER: (keyof typeof ORNAMENTS)[] = [
  'ball',
  'starLine',
  'berries',
  'star',
  'starLine',
  'ball',
  'berries',
  'starLine',
];

/** 장식 16개 — 링 안쪽·바깥쪽을 번갈아 */
const ornaments = () => {
  let out = '';
  for (let i = 0; i < 16; i += 1) {
    const a = (i / 16) * TAU - Math.PI / 2 + 0.2;
    const [x, y] = at(a, R + (i % 2 ? -9 : 8));
    out += ORNAMENTS[ORNAMENT_ORDER[i % ORNAMENT_ORDER.length]](x, y);
  }
  return out;
};

/** <svg viewBox="0 0 240 240"> 안에 들어갈 조각 — 고정 그림(사용자 입력 없음) */
export const WREATH_MARKUP = band() + lights() + beads() + ornaments();

/** satori(공유 이미지)용 — <img src> 에 바로 넣는 SVG data URI */
export const wreathDataUri = () =>
  `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WREATH_VIEWBOX} ${WREATH_VIEWBOX}">${WREATH_MARKUP}</svg>`
  )}`;

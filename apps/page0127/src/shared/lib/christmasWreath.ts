/**
 * 크리스마스 리스 그림 (HJ 2026-12-01 E2 시안)
 *
 * 길쭉한 잎 6겹 + 빨간 열매 + 작은 구슬·별 조금. 전구 줄·흰 구슬 줄은 뺐다(HJ "정신없어 보인다", "잎은 이전이 더 좋다").
 * 매듭(리본)은 없다(HJ "리본은 빼도 돼"). 평면 단색 — 그라데이션·3D 는 page0127. 그림 문법이 아니다(당근도 평면).
 *
 * 오늘의 문장 화면(인라인 SVG)과 공유 이미지(satori, data URI)가 같은 그림을 쓰도록 SVG 조각 문자열을 여기 한 곳에서 만든다.
 * 그림 파일이 아니라 계산이라 새 이미지 요청이 없다(LCP 영향 X).
 * 난수는 고정 씨앗이라 서버·브라우저가 늘 같은 글자를 만든다(하이드레이션 불일치 X).
 */
export const WREATH_VIEWBOX = 240;

const C = WREATH_VIEWBOX / 2;
const R = 92;
const TAU = Math.PI * 2;

const LEAF_GREENS = ['#2f8f4e', '#277a42', '#38a05a', '#226b3a'] as const;
const RED = '#d64554';
const GOLD = '#f5c445';
const BLUE = '#4aa3e0';

/** 공유 이미지에서 당근을 세울 자리 — 맨 위(12시) 이 각도 안의 열매·장식은 당근에 가려서 뺀다 */
const TOP = -Math.PI / 2;
const TOP_GAP = 0.3;

const round = (n: number) => Math.round(n * 10) / 10;

const seeded = (seed: number) => {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
};

const nearTop = (a: number) => {
  const d = (((a - TOP) % TAU) + TAU) % TAU;
  return Math.min(d, TAU - d) < TOP_GAP;
};

const starPoints = (x: number, y: number, r: number) =>
  Array.from({ length: 10 }, (_, k) => {
    const a = -Math.PI / 2 + (k * Math.PI) / 5;
    const rr = k % 2 ? r * 0.45 : r;
    return `${round(x + Math.cos(a) * rr)},${round(y + Math.sin(a) * rr)}`;
  }).join(' ');

/** 리스 조각 — topGap 이면 12시 자리의 열매·장식을 뺀다(공유 이미지의 당근 자리). 잎은 링이 끊기지 않게 그대로 둔다 */
const build = (topGap: boolean) => {
  const skip = (a: number) => topGap && nearTop(a);
  const rnd = seeded(7);
  let out = '';

  // 잎 6겹 × 50장 — 겹마다 반지름·기울기를 조금씩 달리해 덤불처럼(흔들림은 작게, 바깥 선이 고르게)
  for (let layer = 0; layer < 6; layer += 1) {
    for (let i = 0; i < 50; i += 1) {
      const a = (i / 50) * TAU + layer * 0.06 + rnd() * 0.05;
      const r = R + (layer - 2.5) * 6 + (rnd() - 0.5) * 2.5;
      const rotate =
        (a * 180) / Math.PI + 90 + (layer - 2.5) * 18 + (rnd() - 0.5) * 12;
      const x = round(C + Math.cos(a) * r);
      const y = round(C + Math.sin(a) * r);
      out += `<ellipse cx="${x}" cy="${y}" rx="12.5" ry="5.4" transform="rotate(${round(rotate)} ${x} ${y})" fill="${LEAF_GREENS[(i + layer) % LEAF_GREENS.length]}"/>`;
    }
  }

  // 열매 세 알씩 12군데 — 링 바깥·안쪽으로 번갈아
  for (let k = 0; k < 12; k += 1) {
    const a = (k / 12) * TAU + 0.3;
    if (skip(a)) continue;
    const off = k % 2 ? 7 : -5;
    const x = C + Math.cos(a) * (R + off);
    const y = C + Math.sin(a) * (R + off);
    out +=
      `<circle cx="${round(x - 4)}" cy="${round(y)}" r="5" fill="${RED}"/>` +
      `<circle cx="${round(x + 4)}" cy="${round(y + 2)}" r="4.5" fill="#c23a49"/>` +
      `<circle cx="${round(x)}" cy="${round(y - 4.5)}" r="4" fill="#e0606d"/>`;
  }

  // 열매 사이사이 작은 구슬(금·파랑)과 별
  for (let k = 0; k < 12; k += 1) {
    const a = (k / 12) * TAU + 0.3 + TAU / 24;
    if (skip(a)) continue;
    const r = R + (k % 2 ? -3 : 4);
    const x = round(C + Math.cos(a) * r);
    const y = round(C + Math.sin(a) * r);
    out +=
      k % 2
        ? `<polygon points="${starPoints(x, y, 6)}" fill="${GOLD}"/>`
        : `<rect x="${round(x - 2)}" y="${round(y - 9)}" width="4" height="3" rx="1" fill="#e9e3d6"/>` +
          `<circle cx="${x}" cy="${y}" r="6.5" fill="${k % 4 ? BLUE : GOLD}"/>`;
  }
  return out;
};

/** 리스 꼭대기에 매듭처럼 세우는 당근(CarrotSvg 와 같은 모양·홈 세 줄, 60×98 → 약 69×113, 링 위로 머리를 내민다) */
const TOP_CARROT =
  `<g transform="translate(85.5 -32) scale(1.15)">` +
  `<rect x="11" y="11" width="18" height="29" rx="9" transform="rotate(-12 20 38)" fill="#2f8f4e"/>` +
  `<rect x="31" y="11" width="18" height="29" rx="9" transform="rotate(12 40 38)" fill="#2f8f4e"/>` +
  `<rect x="21" y="5" width="18" height="35" rx="9" fill="#38a05a"/>` +
  `<path d="M30 30 C49 30 57 38 57 51 C57 68 46 82 38 89 C34 92.5 26 92.5 22 89 C14 82 3 68 3 51 C3 38 11 30 30 30 Z" fill="#f2862b"/>` +
  `<path d="M14 41 C16 37.5 19 35.5 23 35" stroke="#fff" stroke-width="2.6" fill="none" stroke-linecap="round" opacity=".4"/>` +
  // 홈 — 진한 선 + 바로 아래 밝은 선(CarrotSvg GROOVES 와 같은 자리)
  (
    [
      [30, 45, 45],
      [14, 28, 63],
      [27, 38, 79],
    ] as const
  )
    .map(
      ([x1, x2, y]) =>
        `<path d="M${x1} ${y} Q${(x1 + x2) / 2} ${y - 2} ${x2} ${y}" stroke="#d2600d" stroke-width="1.8" fill="none" stroke-linecap="round" opacity=".75"/>` +
        `<path d="M${x1 + 0.5} ${y + 1.6} Q${(x1 + x2) / 2} ${y - 0.4} ${x2 - 0.5} ${y + 1.6}" stroke="#ffb06a" stroke-width="1.1" fill="none" stroke-linecap="round" opacity=".7"/>`
    )
    .join('') +
  `</g>`;

/** <svg viewBox="0 0 240 240"> 안에 들어갈 조각 — 화면용(책 뒤라 꼭대기 당근 없음). 고정 그림(사용자 입력 없음) */
export const WREATH_MARKUP = build(false);

/** 공유 이미지 리스는 꼭대기 당근 잎이 링 위로 나오게 viewBox 를 위로 이만큼 늘린다(240 기준 단위) */
export const WREATH_TOP_EXTRA = 28;

/** satori(공유 이미지)용 — 12시에 당근을 세운 리스, <img src> 에 바로 넣는 SVG data URI */
export const wreathDataUri = () =>
  `data:image/svg+xml;utf8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -${WREATH_TOP_EXTRA} ${WREATH_VIEWBOX} ${WREATH_VIEWBOX + WREATH_TOP_EXTRA}">${build(true)}${TOP_CARROT}</svg>`
  )}`;
